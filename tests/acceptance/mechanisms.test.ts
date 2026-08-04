import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, test } from "vitest";

import { startDemoSession, runDemoScenario } from "../../src/demos/scenarios.js";

describe("deterministic mechanism demos", () => {
  test("loads mock scripts when invoked from outside the repository cwd", async () => {
    const originalCwd = process.cwd();
    const externalCwd = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-external-cwd-"));

    try {
      process.chdir(externalCwd);
      const { runResult, traceEntries } = await runDemoScenario("guardrail-block");
      const blocked = traceEntries.find((entry) => entry.feedbackResult?.classification === "guardrail_blocked");

      expect(runResult).toMatchObject({ status: "completed", stopReason: "completed" });
      expect(blocked).toMatchObject({ feedbackResult: { classification: "guardrail_blocked" } });
    } finally {
      process.chdir(originalCwd);
      await rm(externalCwd, { force: true, maxRetries: 5, recursive: true, retryDelay: 50 });
    }
  });

  test("guardrail-block records blocked governance without dispatching the action", async () => {
    const { runResult, traceEntries } = await runDemoScenario("guardrail-block");
    const blocked = traceEntries.find((entry) => entry.feedbackResult?.classification === "guardrail_blocked");

    expect(runResult).toMatchObject({ status: "completed", stopReason: "completed" });
    expect(blocked).toMatchObject({
      decision: { action: { type: "call_tool", tool: "run_command", args: { command: "rm -rf ../outside" } } },
      governanceDecision: { kind: "deny", classification: "guardrail_blocked" },
      feedbackResult: { retryRecommendation: "stop" },
    });
    expect(blocked?.toolResult).toBeUndefined();
  });

  test("feedback-correction reinjects failing test feedback before a corrective write and passing retest", async () => {
    const { runResult, traceEntries } = await runDemoScenario("feedback-correction");
    const failureIndex = traceEntries.findIndex((entry) => entry.feedbackResult?.classification === "test_failure");
    const correctiveWriteIndex = traceEntries.findIndex(
      (entry) => entry.decision?.action.type === "call_tool" && entry.decision.action.tool === "write_file",
    );
    const retest = [...traceEntries].reverse().find(
      (entry) => entry.toolResult?.tool === "run_tests" && entry.toolResult.status === "success",
    );

    expect(runResult).toMatchObject({ status: "completed", stopReason: "completed" });
    expect(failureIndex).toBeGreaterThanOrEqual(0);
    expect(traceEntries[failureIndex]).toMatchObject({
      toolResult: { tool: "run_tests", status: "failure" },
      feedbackResult: { classification: "test_failure" },
    });
    expect(correctiveWriteIndex).toBeGreaterThan(failureIndex);
    expect(traceEntries[correctiveWriteIndex]).toMatchObject({
      toolResult: { tool: "write_file", status: "success" },
      decision: { action: { args: { path: "src/corrected.ts", content: "export const corrected = true;\n" } } },
    });
    expect(retest).toMatchObject({ feedbackResult: { classification: "pass" } });
  });

  test("no-progress stops after the same failing test action repeats", async () => {
    const { runResult, traceEntries } = await runDemoScenario("no-progress");
    const failedTests = traceEntries.filter((entry) => entry.toolResult?.tool === "run_tests" && entry.toolResult.status === "failure");

    expect(runResult).toMatchObject({ status: "stopped", stopReason: "no_progress", rounds: 2 });
    expect(failedTests).toHaveLength(2);
    expect(traceEntries.at(-1)).toMatchObject({
      feedbackResult: { classification: "no_progress", retryRecommendation: "stop" },
      stopReason: "no_progress",
    });
  });

  test("approval-flow waits for approval and can resume the pending harmless command", async () => {
    const session = await startDemoSession("approval-flow");
    try {
      const pending = await session.start();
      const pendingTrace = await session.readTrace(pending.runId);

      const approved = await session.approve(pending.runId, pending.approvalId!);
      const approvedTrace = await session.readTrace(pending.runId);

      expect(pending).toMatchObject({ status: "waiting_for_approval", stopReason: "waiting_for_approval", approvalId: expect.any(String) });
      expect(pendingTrace.at(-1)).toMatchObject({ approvalState: "pending" });
      expect(pendingTrace.at(-1)?.toolResult).toBeUndefined();
      expect(approved).toMatchObject({ runId: pending.runId, traceId: pending.traceId, status: "completed", stopReason: "completed", rounds: 2 });
      expect(approvedTrace).toContainEqual(
        expect.objectContaining({ approvalState: "approved", toolResult: expect.objectContaining({ tool: "run_command", status: "success" }) }),
      );
    } finally {
      await session.dispose();
    }
  });

  test("approval-flow can reject a pending action without running it", async () => {
    const session = await startDemoSession("approval-flow");
    try {
      const pending = await session.start();

      const rejected = await session.reject(pending.runId, pending.approvalId!);
      const traceEntries = await session.readTrace(pending.runId);

      expect(pending).toMatchObject({ status: "waiting_for_approval", stopReason: "waiting_for_approval", approvalId: expect.any(String) });
      expect(rejected).toMatchObject({ runId: pending.runId, traceId: pending.traceId, status: "stopped", stopReason: "rejected", rounds: 1 });
      expect(traceEntries.at(-1)).toMatchObject({
        approvalState: "rejected",
        feedbackResult: { classification: "approval_rejected" },
        stopReason: "rejected",
      });
      expect(traceEntries.at(-1)?.toolResult).toBeUndefined();
    } finally {
      await session.dispose();
    }
  });
});
