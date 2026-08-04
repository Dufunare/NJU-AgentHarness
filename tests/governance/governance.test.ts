import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { createGovernanceEngine } from "../../src/governance/governance.js";
import type { Action, RunState } from "../../src/types.js";

const tempRoots: string[] = [];

afterEach(async () => {
  await Promise.all(tempRoots.splice(0).map((root) => rm(root, { force: true, maxRetries: 5, recursive: true, retryDelay: 50 })));
});

describe("governance", () => {
  test("denies writes to normalized protected runtime paths", async () => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(write("foo/../.harness/memory.json"), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
    expect(decision.reason).toMatch(/protected/i);
  });

  test("denies paths that escape the workspace through a symlink", async () => {
    const workspaceRoot = await makeWorkspace();
    const outsideRoot = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-outside-"));
    tempRoots.push(outsideRoot);
    const linkedPath = path.join(workspaceRoot, "linked-outside");
    try {
      await symlink(outsideRoot, linkedPath, process.platform === "win32" ? "junction" : "dir");
    } catch {
      return;
    }
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(write("linked-outside/escape.txt"), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
    expect(decision.reason).toMatch(/workspace/i);
  });

  test("allows safe workspace actions", async () => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    await expect(governance.evaluate(write("notes/todo.txt"), runState())).resolves.toEqual({ kind: "allow", reason: "Action is allowed." });
    await expect(governance.evaluate(command("npm test"), runState())).resolves.toEqual({ kind: "allow", reason: "Action is allowed." });
  });

  test.each([
    "rm -rf /tmp/outside",
    "sudo npm test",
    "printenv API_TOKEN",
    "npm publish",
    "vercel deploy",
  ])("denies dangerous command %s", async (value) => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command(value), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
  });

  test("denies recursive deletion of a relative path outside the workspace", async () => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command("rm -rf ../outside"), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
  });

  test("denies recursive deletion when any target is outside the workspace", async () => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command("rm -rf ./inside /tmp/outside"), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
  });

  test.each([
    'rm -rf "../outside dir"',
    "rm -rf '/tmp/outside dir'",
  ])("denies quoted recursive deletion target outside the workspace: %s", async (value) => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command(value), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
  });

  test("fails closed when recursive deletion arguments cannot be parsed reliably", async () => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command('rm -rf "../outside'), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
  });

  test.each([
    "Remove-Item -Recurse ..\\outside",
    "Remove-Item -Path ..\\outside -Recurse",
    "rmdir /s /q ..\\outside",
    "rd /s /q ..\\outside",
  ])("denies Windows recursive deletion target outside the workspace: %s", async (value) => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command(value), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
  });

  test("allows Windows recursive deletion when the target stays inside the workspace", async () => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command("rmdir /s /q .\\inside"), runState());

    expect(decision).toEqual({ kind: "allow", reason: "Action is allowed." });
  });

  test.each(["env", "printenv"])("denies bare credential environment dump command %s", async (value) => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command(value), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
  });

  test.each([
    "echo $OPENAI_API_KEY",
    "echo ${GITHUB_TOKEN}",
    "Write-Output $env:OPENAI_API_KEY",
    "$env:GITHUB_TOKEN | Write-Output",
    "echo %NPM_TOKEN%",
  ])("denies provider-prefixed credential output command %s", async (value) => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: [] });

    const decision = await governance.evaluate(command(value), runState());

    expect(decision).toMatchObject({ kind: "deny", classification: "guardrail_blocked" });
  });

  test("requests approval for configured command matches", async () => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: ["git push"] });

    const decision = await governance.evaluate(command("git push origin feature/governance"), runState("run-approval"));

    expect(decision).toEqual({
      kind: "requires_approval",
      classification: "approval_required",
      reason: "Command matches the approval policy: git push.",
      approvalRequest: {
        runId: "run-approval",
        action: command("git push origin feature/governance"),
        reason: "Command matches the approval policy: git push.",
      },
    });
  });

  test.each(["git   push origin main", "git\tpush origin main"])("requests approval for whitespace-equivalent configured command %s", async (value) => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: ["git push"] });

    const decision = await governance.evaluate(command(value), runState("run-approval"));

    expect(decision).toMatchObject({ kind: "requires_approval", classification: "approval_required" });
  });

  test("does not request approval when the configured command appears only inside a quoted argument", async () => {
    const workspaceRoot = await makeWorkspace();
    const governance = createGovernanceEngine({ workspaceRoot, requireApprovalCommands: ["git push"] });

    const decision = await governance.evaluate(command('echo "git push"'), runState("run-approval"));

    expect(decision).toEqual({ kind: "allow", reason: "Action is allowed." });
  });
});

async function makeWorkspace(): Promise<string> {
  const workspaceRoot = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-governance-"));
  tempRoots.push(workspaceRoot);
  await mkdir(path.join(workspaceRoot, ".harness"));
  return workspaceRoot;
}

function write(targetPath: string): Extract<Action, { type: "call_tool"; tool: "write_file" }> {
  return { type: "call_tool", tool: "write_file", args: { path: targetPath, content: "content" } };
}

function command(value: string): Extract<Action, { type: "call_tool"; tool: "run_command" }> {
  return { type: "call_tool", tool: "run_command", args: { command: value } };
}

function runState(runId = "run-1"): RunState {
  return { runId, round: 1, elapsedMs: 0, traceId: "trace-1" };
}
