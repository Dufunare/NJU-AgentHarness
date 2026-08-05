import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { FileApprovalStore } from "../../src/approvals/approvalStore.js";
import { FileRunSnapshotStore } from "../../src/approvals/runSnapshotStore.js";
import type { ApprovalRequest, PendingRunSnapshot } from "../../src/types.js";

const tempRoots: string[] = [];

afterEach(async () => {
  await Promise.all(tempRoots.splice(0).map((root) => rm(root, { force: true, maxRetries: 5, recursive: true, retryDelay: 50 })));
});

describe("FileApprovalStore", () => {
  test("persists approved pending actions for resume", async () => {
    const workspaceRoot = await makeWorkspace();
    const store = new FileApprovalStore(workspaceRoot);
    const request = approvalRequest("run-approved");

    await store.saveApproval(request);
    await store.markApproved(request.runId, request.approvalId);

    await expect(store.loadApproval(request.runId)).resolves.toEqual({ status: "approved", request });
    await expect(readFile(path.join(workspaceRoot, ".harness", "approvals", "run-approved.json"), "utf8")).resolves.toContain('"status": "approved"');
  });

  test("persists rejected pending actions", async () => {
    const workspaceRoot = await makeWorkspace();
    const store = new FileApprovalStore(workspaceRoot);
    const request = approvalRequest("run-rejected");

    await store.saveApproval(request);
    await store.markRejected(request.runId, request.approvalId);

    await expect(store.loadApproval(request.runId)).resolves.toEqual({ status: "rejected", request });
  });

  test("rejects a stale generation without changing the later approval", async () => {
    const workspaceRoot = await makeWorkspace();
    const store = new FileApprovalStore(workspaceRoot);
    const request = approvalRequest("run-later");
    await store.saveApproval(request);

    await expect(store.markApproved(request.runId, "approval-stale")).rejects.toThrow(/generation mismatch/i);

    await expect(store.loadApproval(request.runId)).resolves.toEqual({ status: "pending", request });
  });

  test("rejects configured secret values instead of persisting approval records", async () => {
    const workspaceRoot = await makeWorkspace();
    const store = new FileApprovalStore(workspaceRoot, ["raw-provider-secret"]);
    const request: ApprovalRequest = {
      runId: "run-secret-approval",
      approvalId: "approval-secret",
      action: { type: "call_tool", tool: "run_command", args: { command: "echo raw-provider-secret" } },
      reason: "Approval needs raw-provider-secret but credentialRef is safe metadata.",
    };

    await expect(store.saveApproval(request)).rejects.toThrow("Secret-bearing pending approval state cannot be persisted.");
    await expect(readFile(path.join(workspaceRoot, ".harness", "approvals", "run-secret-approval.json"), "utf8")).rejects.toThrow(/ENOENT/);
  });
});

describe("FileRunSnapshotStore", () => {
  test("round-trips snapshots including elapsedMs and deletes them", async () => {
    const workspaceRoot = await makeWorkspace();
    const store = new FileRunSnapshotStore(workspaceRoot);
    const snapshot = pendingSnapshot();

    await store.save(snapshot);

    await expect(store.load(snapshot.runId)).resolves.toEqual(snapshot);
    await expect(readFile(path.join(workspaceRoot, ".harness", "runs", "run-snapshot.json"), "utf8")).resolves.toContain('"elapsedMs": 1234');

    await store.delete(snapshot.runId);

    await expect(store.load(snapshot.runId)).rejects.toThrow(/not found/i);
  });

  test("acquires a claim once and keeps a later replacement when the claim is released", async () => {
    const workspaceRoot = await makeWorkspace();
    const store = new FileRunSnapshotStore(workspaceRoot);
    const original = pendingSnapshot();
    const replacement = {
      ...original,
      approvalId: "approval-next",
      round: original.round + 1,
      pendingAction: { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push second" } },
    };
    await store.save(original);

    await expect(store.acquireClaim(original.runId)).resolves.toBeUndefined();
    await expect(store.load(original.runId)).resolves.toEqual(original);
    await expect(store.acquireClaim(original.runId)).rejects.toThrow(/claimed/i);
    await expect(store.consume(original.runId, original.approvalId)).resolves.toEqual(original);
    await expect(store.load(original.runId)).rejects.toThrow(/not found/i);
    await store.save(replacement);
    await store.releaseClaim(original.runId);

    await expect(store.load(original.runId)).resolves.toEqual(replacement);
  });

  test("rejects a stale generation without consuming the current snapshot", async () => {
    const workspaceRoot = await makeWorkspace();
    const store = new FileRunSnapshotStore(workspaceRoot);
    const snapshot = pendingSnapshot();
    await store.save(snapshot);

    await store.acquireClaim(snapshot.runId);
    await expect(store.consume(snapshot.runId, "approval-stale")).rejects.toThrow(/generation mismatch/i);

    await expect(store.load(snapshot.runId)).resolves.toEqual(snapshot);
    await store.releaseClaim(snapshot.runId);
    await store.acquireClaim(snapshot.runId);
    await expect(store.consume(snapshot.runId, snapshot.approvalId)).resolves.toEqual(snapshot);
    await store.releaseClaim(snapshot.runId);
  });

  test("rejects configured secret values while preserving credentialRef runtime identity for ordinary snapshots", async () => {
    const workspaceRoot = await makeWorkspace();
    const store = new FileRunSnapshotStore(workspaceRoot, ["raw-provider-secret"]);
    const snapshot: PendingRunSnapshot = {
      ...pendingSnapshot(),
      pendingAction: { type: "call_tool", tool: "run_command", args: { command: "echo raw-provider-secret" } },
      runtimeConfigIdentity: {
        ...pendingSnapshot().runtimeConfigIdentity,
        llm: { provider: "openai_compatible", baseUrl: "https://llm.example/v1", model: "test-model", credentialRef: "OPENAI_API_KEY", timeoutMs: 1000 },
      },
    };

    await expect(store.save(snapshot)).rejects.toThrow("Secret-bearing pending approval state cannot be persisted.");
    await expect(readFile(path.join(workspaceRoot, ".harness", "runs", "run-snapshot.json"), "utf8")).rejects.toThrow(/ENOENT/);

    const ordinary = { ...snapshot, pendingAction: { type: "call_tool" as const, tool: "run_command" as const, args: { command: "echo safe" } } };
    await store.save(ordinary);

    const loaded = await store.load(ordinary.runId);
    expect(loaded.runtimeConfigIdentity.llm).toMatchObject({ credentialRef: "OPENAI_API_KEY" });
  });
});

async function makeWorkspace(): Promise<string> {
  const workspaceRoot = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-approvals-"));
  tempRoots.push(workspaceRoot);
  return workspaceRoot;
}

function approvalRequest(runId: string): ApprovalRequest {
  return {
    runId,
    approvalId: `${runId}-approval`,
    action: { type: "call_tool", tool: "run_command", args: { command: "git push" } },
    reason: "Command matches the approval policy: git push.",
  };
}

function pendingSnapshot(): PendingRunSnapshot {
  return {
    runId: "run-snapshot",
    approvalId: "approval-snapshot",
    goal: "Update the project.",
    round: 2,
    context: [{ role: "user", content: "Update the project." }],
    pendingAction: { type: "call_tool", tool: "run_command", args: { command: "git push" } },
    elapsedMs: 1234,
    retryState: { lastFingerprint: "fingerprint", repeatCount: 1 },
    traceId: "trace-snapshot",
    providerConfigRef: "scripted-mock",
    runtimeConfigIdentity: {
      workspaceRoot: "C:/workspace",
      enabledTools: ["read_file", "write_file", "run_command", "run_tests"],
      testCommand: "npm.cmd test",
      commandTimeoutMs: 5000,
      maxRounds: 4,
      wallClockBudgetMs: 30000,
      feedbackRetryPolicy: { noProgressThreshold: 2 },
      outputLimits: { stdoutChars: 1000, stderrChars: 1000, fileContentChars: 1000 },
      approvalPolicy: { requireApprovalCommands: ["git push"] },
      memory: { path: "C:/workspace/.harness/memory.json" },
      trace: { path: "C:/workspace/.harness/traces" },
      llm: { provider: "scripted_mock", mockScriptPath: "script.json" },
    },
  };
}
