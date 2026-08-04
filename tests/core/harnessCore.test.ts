import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FileApprovalStore } from "../../src/approvals/approvalStore.js";
import { FileRunSnapshotStore } from "../../src/approvals/runSnapshotStore.js";
import { buildContext } from "../../src/core/context.js";
import { HarnessCore } from "../../src/core/harnessCore.js";
import { classifyFeedback } from "../../src/feedback/classifier.js";
import { createFeedbackEngine } from "../../src/feedback/engine.js";
import { ScriptedMockLLM } from "../../src/llm/scriptedMock.js";
import type {
  Action,
  ApprovalRequest,
  ApprovalStore,
  ContextMessage,
  FeedbackEngine,
  FeedbackInput,
  FeedbackResult,
  GovernanceDecision,
  GovernanceEngine,
  HarnessConfig,
  LLMProvider,
  MemoryCheckpoint,
  MemoryStore,
  NoProgressDecision,
  RetryState,
  RunResult,
  RunSnapshotStore,
  RunState,
  RunStopReason,
  ToolRegistry,
  ToolResult,
  TraceEntry,
  TraceStore,
} from "../../src/types.js";

const tempRoots: string[] = [];

afterEach(async () => {
  vi.useRealTimers();
  await Promise.all(tempRoots.splice(0).map((root) => rm(root, { force: true, maxRetries: 5, recursive: true, retryDelay: 50 })));
});

describe("buildContext", () => {
  test("orders system rules, config, memory, goal, and observations deterministically", () => {
    const memory: ContextMessage[] = [
      { role: "memory", content: "memory one" },
      { role: "memory", content: "memory two" },
    ];
    const observations: ContextMessage[] = [
      { role: "tool", content: "tool result" },
      { role: "feedback", content: "feedback result" },
    ];

    expect(buildContext(config(), memory, "Ship the feature.", observations)).toEqual([
      { role: "system", content: "You are NJU-AgentHarness. Use the enabled tools and return a valid action." },
      expect.objectContaining({ role: "system", content: expect.stringContaining('"maxRounds":4') }),
      ...memory,
      { role: "user", content: "Ship the feature." },
      ...observations,
    ]);
  });
});

describe("HarnessCore", () => {
  test("runs tools, reinjects pass feedback, and only completes on an explicit done action", async () => {
    const trace = new InMemoryTraceStore();
    const memory = new InMemoryMemoryStore([{ role: "memory", content: "remember the project" }]);
    const tools = new RecordingTools();
    const llm = new ScriptedMockLLM([
      {
        expect: { contextContains: "remember the project" },
        respond: toolOutput("run_tests"),
      },
      {
        expect: { feedbackClassification: "pass", lastTool: "run_tests" },
        respond: doneOutput("Tests passed; implementation is complete."),
      },
    ]);
    const core = createCore({ llm, memory, tools, trace });

    const result = await core.run("Run the tests.");

    expect(result).toMatchObject({ status: "completed", stopReason: "completed", rounds: 2, finalMessage: "done" });
    expect(tools.actions).toHaveLength(1);
    expect(memory.checkpoints).toEqual([
      expect.objectContaining({ runId: result.runId, traceId: result.traceId, stopReason: "completed" }),
    ]);
    expect(trace.entries(result.runId)).toEqual([
      expect.objectContaining({ round: 1, toolResult: expect.objectContaining({ tool: "run_tests" }) }),
      expect.objectContaining({ round: 2, stopReason: "completed" }),
    ]);
  });

  test("reinjects invalid actions and stops only after no-progress reaches its threshold", async () => {
    const trace = new InMemoryTraceStore();
    const llm = new ScriptedMockLLM([
      { respond: invalidOutput() },
      { expect: { feedbackClassification: "invalid_action" }, respond: invalidOutput() },
    ]);
    const tools = new RecordingTools();
    const feedback = new TestFeedbackEngine(2);
    const core = createCore({ llm, tools, trace, feedback });

    const result = await core.run("Recover from malformed actions.");

    expect(result).toMatchObject({ status: "stopped", stopReason: "no_progress", rounds: 2 });
    expect(feedback.inputs).toContainEqual(expect.objectContaining({ terminal: { kind: "no_progress" } }));
    expect(result).toHaveProperty("finalMessage");
    expect(tools.actions).toEqual([]);
    expect(trace.entries(result.runId).at(-1)).toMatchObject({ feedbackResult: { classification: "no_progress" }, stopReason: "no_progress" });
  });

  test("does not dispatch guardrail-denied actions and lets the LLM finish after feedback", async () => {
    const tools = new RecordingTools();
    const llm = new ScriptedMockLLM([
      { respond: commandOutput("rm -rf /") },
      { expect: { feedbackClassification: "guardrail_blocked" }, respond: doneOutput("I will not do that.") },
    ]);
    const core = createCore({
      llm,
      tools,
      governance: new TestGovernance((action) =>
        action.type === "call_tool"
          ? { kind: "deny", classification: "guardrail_blocked", reason: "Dangerous command." }
          : { kind: "allow", reason: "Allowed." },
      ),
    });

    const result = await core.run("Delete files.");

    expect(result.stopReason).toBe("completed");
    expect(tools.actions).toEqual([]);
  });

  test("stops with no progress when governance repeatedly denies the same action", async () => {
    const trace = new InMemoryTraceStore();
    const tools = new RecordingTools();
    const llm = new ScriptedMockLLM([
      { respond: commandOutput("rm -rf /") },
      { expect: { feedbackClassification: "guardrail_blocked" }, respond: commandOutput("rm -rf /") },
    ]);
    const core = createCore({
      llm,
      tools,
      trace,
      feedback: new TestFeedbackEngine(2),
      governance: new TestGovernance((action) =>
        action.type === "call_tool"
          ? { kind: "deny", classification: "guardrail_blocked", reason: "Dangerous command." }
          : { kind: "allow", reason: "Allowed." },
      ),
    });

    const result = await core.run("Keep trying the blocked command.");

    expect(result).toMatchObject({ status: "stopped", stopReason: "no_progress", rounds: 2 });
    expect(tools.actions).toEqual([]);
    expect(trace.entries(result.runId).at(-1)).toMatchObject({
      feedbackResult: { classification: "no_progress", retryRecommendation: "stop" },
      stopReason: "no_progress",
    });
  });

  test("isolates feedback retry state between sequential independent runs on one core", async () => {
    const trace = new InMemoryTraceStore();
    const tools = new FailingTools();
    const core = createCore({
      llm: new ContextDrivenLLM(commandOutput("npm.cmd test"), doneOutput("Handled feedback.")),
      tools,
      trace,
      feedback: createFeedbackEngine({ noProgressThreshold: 2 }),
      config: config({ feedbackRetryPolicy: { noProgressThreshold: 2 } }),
    });

    const first = await core.run("First independent run.");
    const second = await core.run("Second independent run.");

    expect(first).toMatchObject({ status: "completed", stopReason: "completed", rounds: 2 });
    expect(second).toMatchObject({ status: "completed", stopReason: "completed", rounds: 2 });
    expect(trace.entries(first.runId).find((entry) => entry.feedbackResult)?.feedbackResult).toMatchObject({ classification: "command_error" });
    expect(trace.entries(second.runId).find((entry) => entry.feedbackResult)?.feedbackResult).toMatchObject({ classification: "command_error" });
    expect(trace.entries(second.runId)).not.toContainEqual(expect.objectContaining({ stopReason: "no_progress" }));
  });

  test("persists approval state then resumes the pending action once with the same run and trace", async () => {
    const root = await temporaryRoot();
    const approvals = new FileApprovalStore(root);
    const snapshots = new FileRunSnapshotStore(root);
    const trace = new InMemoryTraceStore();
    const tools = new RecordingTools();
    const fullScript = [
      { respond: commandOutput("git push") },
      { expect: { feedbackClassification: "pass" as const, lastTool: "run_command" as const }, respond: doneOutput("Published.") },
    ];
    const first = createCore({
      llm: new ScriptedMockLLM(fullScript),
      tools,
      trace,
      approvals,
      snapshots,
      governance: approvalGovernance,
    });

    const waiting = await first.run("Publish the branch.");
    const persisted = await snapshots.load(waiting.runId);
    const resumed = createCore({
      llm: new ScriptedMockLLM(fullScript),
      tools,
      trace,
      approvals,
      snapshots,
      governance: approvalGovernance,
    });

    const result = await resumed.approvePendingAction(waiting.runId, waiting.approvalId!);

    expect(waiting).toMatchObject({ status: "waiting_for_approval", stopReason: "waiting_for_approval", rounds: 1, approvalId: expect.any(String) });
    expect(persisted).toMatchObject({ runId: waiting.runId, approvalId: waiting.approvalId, traceId: waiting.traceId, round: 1, elapsedMs: expect.any(Number) });
    expect(result).toMatchObject({ runId: waiting.runId, traceId: waiting.traceId, status: "completed", rounds: 2 });
    expect(tools.actions).toHaveLength(1);
    await expect(snapshots.load(waiting.runId)).rejects.toThrow(/not found/i);
  });

  test("claims a pending approval before dispatch so concurrent approval cannot execute it twice without fatal trace pollution", async () => {
    const tools = new BlockingTools();
    const core = createCore({
      llm: new ScriptedMockLLM([
        { respond: commandOutput("git push") },
        { expect: { feedbackClassification: "pass", lastTool: "run_command" }, respond: doneOutput("Published once.") },
      ]),
      tools,
      approvals: new InMemoryApprovalStore(),
      snapshots: new InMemorySnapshotStore(),
      governance: approvalGovernance,
    });
    const waiting = await core.run("Publish once.");
    const approvalId = waiting.approvalId!;

    const firstApproval = core.approvePendingAction(waiting.runId, approvalId);
    await tools.dispatchStarted;
    const duplicateApproval = core.approvePendingAction(waiting.runId, approvalId);
    await Promise.resolve();
    await Promise.resolve();
    tools.releaseDispatch();
    const [firstResult, duplicateFailure] = await Promise.allSettled([firstApproval, duplicateApproval]);

    expect(firstResult).toMatchObject({ status: "fulfilled", value: expect.objectContaining({ status: "completed", stopReason: "completed" }) });
    expect(duplicateFailure).toMatchObject({ status: "rejected", reason: expect.objectContaining({ code: "approval_conflict" }) });
    expect(tools.actions).toHaveLength(1);
    expect(traceStopReasons(core, (firstResult as PromiseFulfilledResult<RunResult>).value.runId)).not.toContain("fatal_error");
  });

  test("preserves a replacement snapshot when continuation reaches another approval", async () => {
    const root = await temporaryRoot();
    const snapshots = new FileRunSnapshotStore(root);
    const tools = new RecordingTools();
    const core = createCore({
      llm: new ScriptedMockLLM([
        { respond: commandOutput("git push first") },
        { expect: { feedbackClassification: "pass", lastTool: "run_command" }, respond: commandOutput("git push second") },
        { expect: { feedbackClassification: "pass", lastTool: "run_command" }, respond: doneOutput("Published twice.") },
      ]),
      tools,
      approvals: new FileApprovalStore(root),
      snapshots,
      governance: approvalGovernance,
    });
    const firstWaiting = await core.run("Publish two branches.");

    const secondWaiting = await core.approvePendingAction(firstWaiting.runId, firstWaiting.approvalId!);
    const replacement = await snapshots.load(firstWaiting.runId);

    expect(secondWaiting).toMatchObject({ status: "waiting_for_approval", stopReason: "waiting_for_approval", rounds: 2, approvalId: expect.any(String) });
    expect(secondWaiting.approvalId).not.toBe(firstWaiting.approvalId);
    expect(replacement.approvalId).toBe(secondWaiting.approvalId);
    expect(replacement.pendingAction).toEqual({
      type: "call_tool",
      tool: "run_command",
      args: { command: "git push second" },
    });
    expect(tools.actions).toHaveLength(1);
  });

  test("does not let a stale approval generation execute a later pending action or pollute the pending run", async () => {
    const runId = "stale-approval-retry";
    const approvalId = "approval-b";
    const snapshots = new InMemorySnapshotStore();
    const approvals = new InMemoryApprovalStore();
    const tools = new RecordingTools();
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push second" } };
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Second approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Publish two branches.",
      round: 2,
      context: [{ role: "user", content: "Publish two branches." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 1 },
      traceId: "trace-stale-approval-retry",
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: runtimeIdentity(),
    });
    const core = createCore({
      llm: new ScriptedMockLLM([{ respond: doneOutput("Should remain pending.") }]),
      approvals,
      snapshots,
      tools,
    });

    await expect(core.approvePendingAction(runId, "approval-a")).rejects.toMatchObject({ code: "approval_stale" });

    expect(tools.actions).toEqual([]);
    await expect(snapshots.load(runId)).resolves.toMatchObject({ approvalId, pendingAction });
    expect(await approvals.loadApproval(runId)).toMatchObject({ status: "pending", request: { approvalId } });
  });

  test("rejects duplicate approve after completion as request-level error without trace pollution", async () => {
    const approvals = new StatefulApprovalStore();
    const snapshots = new InMemorySnapshotStore();
    const trace = new InMemoryTraceStore();
    const tools = new RecordingTools();
    const core = createCore({
      llm: new ScriptedMockLLM([
        { respond: commandOutput("git push") },
        { expect: { feedbackClassification: "pass", lastTool: "run_command" }, respond: doneOutput("Published.") },
      ]),
      approvals,
      snapshots,
      trace,
      tools,
      governance: approvalGovernance,
    });
    const waiting = await core.run("Publish once.");
    const completed = await core.approvePendingAction(waiting.runId, waiting.approvalId!);
    const traceCount = trace.entries(waiting.runId).length;

    await expect(core.approvePendingAction(waiting.runId, waiting.approvalId!)).rejects.toMatchObject({ code: "approval_not_pending" });

    expect(completed).toMatchObject({ runId: waiting.runId, traceId: waiting.traceId, status: "completed" });
    expect(tools.actions).toHaveLength(1);
    expect(trace.entries(waiting.runId)).toHaveLength(traceCount);
    expect(trace.entries(waiting.runId)).not.toContainEqual(expect.objectContaining({ stopReason: "fatal_error" }));
  });

  test("rejects duplicate reject after terminal rejection as request-level error without trace pollution", async () => {
    const approvals = new StatefulApprovalStore();
    const snapshots = new InMemorySnapshotStore();
    const trace = new InMemoryTraceStore();
    const tools = new RecordingTools();
    const core = createCore({
      llm: new ScriptedMockLLM([{ respond: commandOutput("git push") }]),
      approvals,
      snapshots,
      trace,
      tools,
      governance: approvalGovernance,
    });
    const waiting = await core.run("Reject once.");
    const rejected = await core.rejectPendingAction(waiting.runId, waiting.approvalId!);
    const traceCount = trace.entries(waiting.runId).length;

    await expect(core.rejectPendingAction(waiting.runId, waiting.approvalId!)).rejects.toMatchObject({ code: "approval_not_pending" });

    expect(rejected).toMatchObject({ runId: waiting.runId, traceId: waiting.traceId, status: "stopped", stopReason: "rejected" });
    expect(tools.actions).toEqual([]);
    expect(trace.entries(waiting.runId)).toHaveLength(traceCount);
    expect(trace.entries(waiting.runId)).not.toContainEqual(expect.objectContaining({ stopReason: "fatal_error" }));
  });

  test("reports missing snapshot with pending approval as request-level state error without trace pollution", async () => {
    const runId = "missing-snapshot-pending";
    const approvalId = "missing-snapshot-pending-approval";
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const approvals = new StatefulApprovalStore();
    const snapshots = new InMemorySnapshotStore();
    const trace = new InMemoryTraceStore();
    const tools = new RecordingTools();
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Approval." });
    const core = createCore({ approvals, snapshots, trace, tools });

    await expect(core.approvePendingAction(runId, approvalId)).rejects.toMatchObject({ code: "approval_snapshot_unavailable" });

    expect(tools.actions).toEqual([]);
    expect(await approvals.loadApproval(runId)).toMatchObject({ status: "pending", request: { approvalId } });
    expect(trace.entries(runId)).toEqual([]);
  });

  test.each([
    ["workspace root", { workspaceRoot: "D:/different-workspace" }],
    ["mock script", { llm: { provider: "scripted_mock" as const, mockScriptPath: "other-script.json" } }],
    ["test command", { testCommand: "npm.cmd run other-test" }],
    ["enabled tools", { enabledTools: ["run_command" as const] }],
    ["feedback retry policy", { feedbackRetryPolicy: { noProgressThreshold: 99 } }],
    ["memory path", { memory: { path: "D:/workspace/.harness/other-memory.json" } }],
    ["trace path", { trace: { path: "D:/workspace/.harness/other-traces" } }],
  ])("rejects approval resume before execution when runtime identity changes: %s", async (_name, override) => {
    const runId = `runtime-${String(_name).replace(/\s/g, "-")}`;
    const approvalId = `${runId}-approval`;
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const approvals = new InMemoryApprovalStore();
    const snapshots = new InMemorySnapshotStore();
    const tools = new RecordingTools();
    const originalConfig = configForWorkspace("D:/workspace");
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Resume with matching runtime.",
      round: 1,
      context: [{ role: "user", content: "Resume with matching runtime." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 1 },
      traceId: `${runId}-trace`,
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: HarnessCore.runtimeConfigIdentity(originalConfig),
    });
    const resumed = createCore({
      config: configForWorkspace("D:/workspace", override),
      approvals,
      snapshots,
      tools,
    });

    await expect(resumed.approvePendingAction(runId, approvalId)).rejects.toMatchObject({ code: "approval_runtime_mismatch" });

    expect(tools.actions).toEqual([]);
    await expect(snapshots.load(runId)).resolves.toMatchObject({ approvalId, pendingAction });
    expect(await approvals.loadApproval(runId)).toMatchObject({ status: "pending" });
  });

  test("rejects approval resume when openai-compatible credential ref changes without storing raw secrets in identity", async () => {
    const runId = "runtime-openai-credential";
    const approvalId = "runtime-openai-credential-approval";
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const approvals = new InMemoryApprovalStore();
    const snapshots = new InMemorySnapshotStore();
    const tools = new RecordingTools();
    const originalConfig = configForWorkspace("D:/workspace", {
      llm: { provider: "openai_compatible", baseUrl: "https://example.test/v1", model: "mock", credentialRef: "cred-a", timeoutMs: 1000 },
    });
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Resume with same real provider config.",
      round: 1,
      context: [{ role: "user", content: "Resume with same real provider config." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 1 },
      traceId: `${runId}-trace`,
      providerConfigRef: "openai_compatible",
      runtimeConfigIdentity: HarnessCore.runtimeConfigIdentity(originalConfig),
    });
    const resumed = createCore({
      config: configForWorkspace("D:/workspace", {
        llm: { provider: "openai_compatible", baseUrl: "https://example.test/v1", model: "mock", credentialRef: "cred-b", timeoutMs: 1000 },
      }),
      approvals,
      snapshots,
      tools,
    });

    await expect(resumed.approvePendingAction(runId, approvalId)).rejects.toMatchObject({ code: "approval_runtime_mismatch" });

    const identityJson = JSON.stringify(HarnessCore.runtimeConfigIdentity(originalConfig));
    expect(identityJson).toContain("cred-a");
    expect(identityJson).not.toContain("sk-");
    expect(tools.actions).toEqual([]);
    await expect(snapshots.load(runId)).resolves.toMatchObject({ approvalId, pendingAction });
    expect(await approvals.loadApproval(runId)).toMatchObject({ status: "pending" });
  });

  test("preserves snapshot and pending approval when provider state restore fails before consume", async () => {
    const runId = "provider-restore-failure";
    const approvalId = "provider-restore-failure-approval";
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const approvals = new InMemoryApprovalStore();
    const snapshots = new InMemorySnapshotStore();
    const tools = new RecordingTools();
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Restore provider.",
      round: 1,
      context: [{ role: "user", content: "Restore provider." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 1 },
      traceId: "provider-restore-failure-trace",
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: HarnessCore.runtimeConfigIdentity(config()),
      providerState: { cursor: 99 },
    });
    const llm: LLMProvider = {
      next: async () => doneOutput("unreachable"),
      restoreState() {
        throw new Error("restore failed");
      },
    };
    const core = createCore({ llm, approvals, snapshots, tools });

    await expect(core.approvePendingAction(runId, approvalId)).rejects.toMatchObject({ code: "approval_provider_restore_failed" });

    expect(tools.actions).toEqual([]);
    await expect(snapshots.load(runId)).resolves.toMatchObject({ approvalId, providerState: { cursor: 99 } });
    expect(await approvals.loadApproval(runId)).toMatchObject({ status: "pending" });
  });

  test("preserves snapshot and pending approval when approval store validation fails before consume", async () => {
    const runId = "approval-store-failure";
    const approvalId = "approval-store-failure-approval";
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const snapshots = new InMemorySnapshotStore();
    const tools = new RecordingTools();
    await snapshots.save({
      runId,
      approvalId,
      goal: "Validate approval.",
      round: 1,
      context: [{ role: "user", content: "Validate approval." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 1 },
      traceId: "approval-store-failure-trace",
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: HarnessCore.runtimeConfigIdentity(config()),
    });
    const core = createCore({ approvals: new FailingApprovalStore(), snapshots, tools });

    await expect(core.approvePendingAction(runId, approvalId)).rejects.toMatchObject({ code: "approval_store_unavailable" });

    expect(tools.actions).toEqual([]);
    await expect(snapshots.load(runId)).resolves.toMatchObject({ approvalId, pendingAction });
  });

  test("does not pollute the run when approval status persistence fails after approved dispatch", async () => {
    const runId = "approval-update-failure";
    const approvalId = "approval-update-failure-approval";
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const approvals = new ApproveFailingApprovalStore();
    const snapshots = new InMemorySnapshotStore();
    const trace = new InMemoryTraceStore();
    const tools = new RecordingTools();
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Validate approval update.",
      round: 1,
      context: [{ role: "user", content: "Validate approval update." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 1 },
      traceId: "approval-update-failure-trace",
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: runtimeIdentity(),
    });
    const core = createCore({ approvals, snapshots, trace, tools });

    const result = await core.approvePendingAction(runId, approvalId);

    expect(result).toMatchObject({ runId, traceId: "approval-update-failure-trace", status: "completed", stopReason: "completed" });
    expect(tools.actions).toEqual([pendingAction]);
    await expect(snapshots.load(runId)).rejects.toThrow(/not found/i);
    expect(await approvals.loadApproval(runId)).toMatchObject({ status: "pending", request: { approvalId } });
    expect(trace.entries(runId)).not.toContainEqual(expect.objectContaining({ stopReason: "fatal_error" }));
  });

  test("rolls approval status back to pending when snapshot consume fails before dispatch", async () => {
    const runId = "snapshot-consume-failure";
    const approvalId = "snapshot-consume-failure-approval";
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const approvals = new StatefulApprovalStore();
    const snapshots = new ConsumeFailingSnapshotStore();
    const trace = new InMemoryTraceStore();
    const tools = new RecordingTools();
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Consume safely.",
      round: 1,
      context: [{ role: "user", content: "Consume safely." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 1 },
      traceId: "snapshot-consume-failure-trace",
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: runtimeIdentity(),
    });
    const core = createCore({ approvals, snapshots, trace, tools });

    await expect(core.approvePendingAction(runId, approvalId)).rejects.toMatchObject({ code: "approval_snapshot_unavailable" });

    expect(tools.actions).toEqual([]);
    await expect(snapshots.load(runId)).resolves.toMatchObject({ approvalId, pendingAction });
    expect(await approvals.loadApproval(runId)).toMatchObject({ status: "pending", request: { approvalId } });
    expect(trace.entries(runId)).toEqual([]);
  });

  test("keeps rejection pending when snapshot consume fails before terminal trace", async () => {
    const runId = "reject-consume-failure";
    const approvalId = "reject-consume-failure-approval";
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const approvals = new StatefulApprovalStore();
    const snapshots = new ConsumeFailingSnapshotStore();
    const trace = new InMemoryTraceStore();
    const tools = new RecordingTools();
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Reject safely.",
      round: 1,
      context: [{ role: "user", content: "Reject safely." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 1 },
      traceId: "reject-consume-failure-trace",
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: runtimeIdentity(),
    });
    const core = createCore({ approvals, snapshots, trace, tools });

    await expect(core.rejectPendingAction(runId, approvalId)).rejects.toMatchObject({ code: "approval_snapshot_unavailable" });

    expect(tools.actions).toEqual([]);
    await expect(snapshots.load(runId)).resolves.toMatchObject({ approvalId, pendingAction });
    expect(await approvals.loadApproval(runId)).toMatchObject({ status: "pending", request: { approvalId } });
    expect(trace.entries(runId)).toEqual([]);
  });

  test("writes one approved terminal trace when approved action triggers no-progress", async () => {
    const runId = "approved-no-progress";
    const approvalId = "approved-no-progress-approval";
    const trace = new InMemoryTraceStore();
    const feedback = new TestFeedbackEngine(1);
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    const approvals = new InMemoryApprovalStore();
    const snapshots = new InMemorySnapshotStore();
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Approve once.",
      round: 1,
      context: [{ role: "user", content: "Approve once." }],
      pendingAction,
      elapsedMs: 10,
      retryState: { repeatCount: 0 },
      traceId: "approved-no-progress-trace",
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: HarnessCore.runtimeConfigIdentity(config()),
    });
    const core = createCore({ approvals, snapshots, trace, feedback });

    const result = await core.approvePendingAction(runId, approvalId);

    const approvedEntries = trace.entries(runId).filter((entry) => entry.approvalState === "approved");
    expect(result).toMatchObject({ status: "stopped", stopReason: "no_progress" });
    expect(approvedEntries).toHaveLength(1);
    expect(approvedEntries[0]).toMatchObject({
      approvalState: "approved",
      feedbackResult: { classification: "no_progress" },
      stopReason: "no_progress",
    });
    expect(trace.entries(runId).filter((entry) => entry.stopReason === "no_progress")).toHaveLength(1);
  });

  test("records rejected approval feedback, deletes the snapshot, and stops as rejected", async () => {
    const root = await temporaryRoot();
    const approvals = new FileApprovalStore(root);
    const snapshots = new FileRunSnapshotStore(root);
    const trace = new InMemoryTraceStore();
    const feedback = new TestFeedbackEngine(2);
    const core = createCore({
      llm: new ScriptedMockLLM([{ respond: commandOutput("git push") }]),
      approvals,
      snapshots,
      trace,
      governance: approvalGovernance,
      feedback,
    });
    const waiting = await core.run("Publish the branch.");

    const result = await core.rejectPendingAction(waiting.runId, waiting.approvalId!);

    expect(result).toMatchObject({ runId: waiting.runId, status: "stopped", stopReason: "rejected", rounds: 1 });
    expect(feedback.inputs).toContainEqual(expect.objectContaining({ terminal: { kind: "approval_rejected" } }));
    expect(result).toHaveProperty("finalMessage");
    expect(trace.entries(waiting.runId).at(-1)).toMatchObject({ approvalState: "rejected", feedbackResult: { classification: "approval_rejected" }, stopReason: "rejected" });
    await expect(snapshots.load(waiting.runId)).rejects.toThrow(/not found/i);
  });

  test("stops at max rounds and records a trace entry when the LLM keeps asking for tools", async () => {
    const trace = new InMemoryTraceStore();
    const core = createCore({
      llm: new ScriptedMockLLM([
        { respond: toolOutput("run_tests") },
        { respond: toolOutput("run_tests") },
      ]),
      trace,
      config: config({ maxRounds: 2, feedbackRetryPolicy: { noProgressThreshold: 3 } }),
      feedback: new TestFeedbackEngine(3),
    });

    const result = await core.run("Loop.");

    expect(result).toMatchObject({ status: "stopped", stopReason: "max_rounds", rounds: 2 });
    expect(trace.entries(result.runId).at(-1)).toMatchObject({ stopReason: "max_rounds" });
  });

  test("creates a fatal-error trace when a dependency throws", async () => {
    const trace = new InMemoryTraceStore();
    const feedback = new TestFeedbackEngine(2);
    const core = createCore({
      llm: { next: async () => { throw new Error("provider offline"); } },
      trace,
      feedback,
    });

    const result = await core.run("Do work.");

    expect(result).toMatchObject({ status: "failed", stopReason: "fatal_error", rounds: 0 });
    expect(feedback.inputs).toContainEqual(expect.objectContaining({ terminal: { kind: "fatal_error", message: "provider offline" } }));
    expect(result).toHaveProperty("finalMessage");
    expect(trace.entries(result.runId)).toEqual([
      expect.objectContaining({ feedbackResult: expect.objectContaining({ classification: "fatal_error" }), stopReason: "fatal_error" }),
    ]);
  });

  test("restores the exact retry state and preserves the elapsed budget after approval", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-04T00:00:01.000Z"));
    const snapshots = new InMemorySnapshotStore();
    const feedback = new TestFeedbackEngine(2);
    const tools = new RecordingTools();
    const runId = "resume-budget";
    const approvalId = "approval-resume-budget";
    const approvals = new InMemoryApprovalStore();
    const retryState: RetryState = { lastFingerprint: "saved-fingerprint", repeatCount: 7 };
    const pendingAction = { type: "call_tool" as const, tool: "run_command" as const, args: { command: "git push" } };
    await approvals.saveApproval({ runId, approvalId, action: pendingAction, reason: "Resume approval." });
    await snapshots.save({
      runId,
      approvalId,
      goal: "Resume within the original budget.",
      round: 1,
      context: [{ role: "user", content: "Resume within the original budget." }],
      pendingAction,
      elapsedMs: 100,
      retryState,
      traceId: "trace-resume-budget",
      providerConfigRef: "scripted_mock",
      runtimeConfigIdentity: runtimeIdentity(config({ wallClockBudgetMs: 100 })),
    });
    const core = createCore({
      config: config({ wallClockBudgetMs: 100 }),
      feedback,
      approvals,
      snapshots,
      tools,
    });

    const result = await core.approvePendingAction(runId, approvalId);

    expect(feedback.restoredStates).toEqual([retryState]);
    expect(tools.actions).toHaveLength(1);
    expect(result).toMatchObject({ status: "stopped", stopReason: "wall_clock_budget_exceeded", rounds: 1 });
  });

  test("stops deterministically before calling the LLM when the wall-clock budget is exhausted", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-04T00:00:01.000Z"));
    const llm = { next: vi.fn<LLMProvider["next"]>() };
    const core = createCore({ llm, config: config({ wallClockBudgetMs: 0 }) });

    const result = await core.run("Do not start work after the budget expires.");

    expect(result).toMatchObject({ status: "stopped", stopReason: "wall_clock_budget_exceeded", rounds: 0 });
    expect(result).toHaveProperty("finalMessage");
    expect(llm.next).not.toHaveBeenCalled();
  });

  test("canonicalizes runtime identity paths for symlinked workspaces and mock scripts", async () => {
    const tempRoot = await temporaryRoot();
    const realWorkspace = path.join(tempRoot, "real-workspace");
    const linkedWorkspace = path.join(tempRoot, "linked-workspace");
    await mkdir(path.join(realWorkspace, "examples"), { recursive: true });
    await writeFile(path.join(realWorkspace, "examples", "script.json"), "[]\n", "utf8");
    try {
      await symlink(realWorkspace, linkedWorkspace, "junction");
    } catch {
      return;
    }

    const identity = HarnessCore.runtimeConfigIdentity(
      config({
        workspaceRoot: linkedWorkspace,
        llm: { provider: "scripted_mock", mockScriptPath: path.join(linkedWorkspace, "examples", "script.json") },
        memory: { path: path.join(linkedWorkspace, ".harness", "memory.json") },
        trace: { path: path.join(linkedWorkspace, ".harness", "traces") },
      }),
    );

    expect(identity.workspaceRoot).toBe(realWorkspace);
    expect(identity.llm).toEqual({ provider: "scripted_mock", mockScriptPath: path.join(realWorkspace, "examples", "script.json") });
  });

  test("resolves relative runtime identity mock script paths from the workspace root", async () => {
    const tempRoot = await temporaryRoot();
    await mkdir(path.join(tempRoot, "scripts"), { recursive: true });
    await writeFile(path.join(tempRoot, "scripts", "mock.json"), "[]\n", "utf8");

    const identity = HarnessCore.runtimeConfigIdentity(
      config({
        workspaceRoot: tempRoot,
        llm: { provider: "scripted_mock", mockScriptPath: "scripts/mock.json" },
        memory: { path: path.join(tempRoot, ".harness", "memory.json") },
        trace: { path: path.join(tempRoot, ".harness", "traces") },
      }),
    );

    expect(identity.llm).toEqual({ provider: "scripted_mock", mockScriptPath: path.join(tempRoot, "scripts", "mock.json") });
  });

  test("canonicalizes equivalent symlinked memory and trace identity paths", async () => {
    const tempRoot = await temporaryRoot();
    const realWorkspace = path.join(tempRoot, "real-workspace");
    const linkedWorkspace = path.join(tempRoot, "linked-workspace");
    await mkdir(path.join(realWorkspace, ".harness"), { recursive: true });
    try {
      await symlink(realWorkspace, linkedWorkspace, "junction");
    } catch {
      return;
    }

    const realIdentity = HarnessCore.runtimeConfigIdentity(
      configForWorkspace(realWorkspace, {
        memory: { path: path.join(realWorkspace, ".harness", "memory.json") },
        trace: { path: path.join(realWorkspace, ".harness", "traces") },
      }),
    );
    const linkedIdentity = HarnessCore.runtimeConfigIdentity(
      configForWorkspace(realWorkspace, {
        memory: { path: path.join(linkedWorkspace, ".harness", "memory.json") },
        trace: { path: path.join(linkedWorkspace, ".harness", "traces") },
      }),
    );

    expect((linkedIdentity as unknown as { memory: unknown }).memory).toEqual((realIdentity as unknown as { memory: unknown }).memory);
    expect((linkedIdentity as unknown as { trace: unknown }).trace).toEqual((realIdentity as unknown as { trace: unknown }).trace);
  });
});

function createCore(overrides: Partial<Dependencies> = {}): HarnessCore {
  return new HarnessCore({
    config: overrides.config ?? config(),
    llm: overrides.llm ?? new ScriptedMockLLM([{ respond: doneOutput("Finished.") }]),
    tools: overrides.tools ?? new RecordingTools(),
    governance: overrides.governance ?? new TestGovernance(() => ({ kind: "allow", reason: "Allowed." })),
    feedback: overrides.feedback ?? new TestFeedbackEngine(2),
    memory: overrides.memory ?? new InMemoryMemoryStore(),
    trace: overrides.trace ?? new InMemoryTraceStore(),
    approvals: overrides.approvals ?? new InMemoryApprovalStore(),
    snapshots: overrides.snapshots ?? new InMemorySnapshotStore(),
  });
}

type Dependencies = {
  config: HarnessConfig;
  llm: LLMProvider;
  tools: ToolRegistry;
  governance: GovernanceEngine;
  feedback: FeedbackEngine;
  memory: MemoryStore;
  trace: TraceStore;
  approvals: ApprovalStore;
  snapshots: RunSnapshotStore;
};

function config(overrides: Partial<HarnessConfig> = {}): HarnessConfig {
  return {
    workspaceRoot: "C:/workspace",
    enabledTools: ["read_file", "write_file", "run_command", "run_tests"],
    testCommand: "npm.cmd test",
    commandTimeoutMs: 5_000,
    maxRounds: 4,
    wallClockBudgetMs: 30_000,
    feedbackRetryPolicy: { noProgressThreshold: 2 },
    outputLimits: { stdoutChars: 1_000, stderrChars: 1_000, fileContentChars: 1_000 },
    approvalPolicy: { requireApprovalCommands: ["git push"] },
    llm: { provider: "scripted_mock", mockScriptPath: "script.json" },
    memory: { path: "C:/workspace/.harness/memory.json" },
    trace: { path: "C:/workspace/.harness/traces" },
    ...overrides,
  };
}

function configForWorkspace(workspaceRoot: string, overrides: Partial<HarnessConfig> = {}): HarnessConfig {
  return config({
    workspaceRoot,
    llm: { provider: "scripted_mock", mockScriptPath: "script.json" },
    memory: { path: path.join(workspaceRoot, ".harness", "memory.json") },
    trace: { path: path.join(workspaceRoot, ".harness", "traces") },
    ...overrides,
  });
}

function runtimeIdentity(configValue: HarnessConfig = config()): ReturnType<typeof HarnessCore.runtimeConfigIdentity> {
  return HarnessCore.runtimeConfigIdentity(configValue);
}

function toolOutput(tool: "run_tests"): { message: string; action: Action; raw: object } {
  return { message: "run tests", action: { type: "call_tool", tool, args: {} }, raw: { source: "test" } };
}

function commandOutput(command: string): { message: string; action: Action; raw: object } {
  return { message: "run command", action: { type: "call_tool", tool: "run_command", args: { command } }, raw: { source: "test" } };
}

function doneOutput(summary: string): { message: string; action: Action; raw: object } {
  return { message: "done", action: { type: "done", summary }, raw: { source: "test" } };
}

function invalidOutput(): { message: string; action: unknown; raw: object } {
  return { message: "bad action", action: { type: "call_tool", tool: "not_real", args: {} }, raw: { source: "test" } };
}

const approvalGovernance: GovernanceEngine = {
  async evaluate(action: Action, state: RunState): Promise<GovernanceDecision> {
    if (action.type !== "call_tool") {
      return { kind: "allow", reason: "Allowed." };
    }
    return {
      kind: "requires_approval",
      classification: "approval_required",
      reason: "Push requires approval.",
      approvalRequest: { runId: state.runId, action, reason: "Push requires approval." },
    };
  },
};

class RecordingTools implements ToolRegistry {
  readonly actions: Extract<Action, { type: "call_tool" }>[] = [];

  async dispatch(action: Extract<Action, { type: "call_tool" }>): Promise<ToolResult> {
    this.actions.push(action);
    return { tool: action.tool, status: "success", stdout: "ok", stderr: "", exitCode: 0, durationMs: 1 };
  }
}

class FailingTools extends RecordingTools {
  override async dispatch(action: Extract<Action, { type: "call_tool" }>): Promise<ToolResult> {
    this.actions.push(action);
    return { tool: action.tool, status: "failure", stdout: "", stderr: "same failure", exitCode: 1, durationMs: 1 };
  }
}

class BlockingTools extends RecordingTools {
  private signalDispatchStarted!: () => void;
  private continueDispatch!: () => void;
  readonly dispatchStarted = new Promise<void>((resolve) => {
    this.signalDispatchStarted = resolve;
  });
  private readonly dispatchRelease = new Promise<void>((resolve) => {
    this.continueDispatch = resolve;
  });

  override async dispatch(action: Extract<Action, { type: "call_tool" }>): Promise<ToolResult> {
    this.actions.push(action);
    this.signalDispatchStarted();
    await this.dispatchRelease;
    return { tool: action.tool, status: "success", stdout: "ok", stderr: "", exitCode: 0, durationMs: 1 };
  }

  releaseDispatch(): void {
    this.continueDispatch();
  }
}

class ContextDrivenLLM implements LLMProvider {
  constructor(
    private readonly initial: { message: string; action: unknown; raw: object },
    private readonly afterFeedback: { message: string; action: unknown; raw: object },
  ) {}

  async next(input: { context: ContextMessage[] }): Promise<{ message: string; action: unknown; raw: object }> {
    return input.context.some((message) => message.role === "feedback") ? this.afterFeedback : this.initial;
  }
}

class TestGovernance implements GovernanceEngine {
  constructor(private readonly decide: (action: Action, state: RunState) => GovernanceDecision) {}

  async evaluate(action: Action, state: RunState): Promise<GovernanceDecision> {
    return this.decide(action, state);
  }
}

class TestFeedbackEngine implements FeedbackEngine {
  private state: RetryState = { repeatCount: 0 };
  readonly inputs: FeedbackInput[] = [];
  readonly restoredStates: RetryState[] = [];

  constructor(private readonly threshold: number) {}

  classify(input: FeedbackInput): FeedbackResult {
    this.inputs.push(input);
    return classifyFeedback(input);
  }

  recordProgress(fingerprint: string): NoProgressDecision {
    const repeatCount = this.state.lastFingerprint === fingerprint ? this.state.repeatCount + 1 : 1;
    this.state = { lastFingerprint: fingerprint, repeatCount };
    return repeatCount >= this.threshold ? { kind: "stop", classification: "no_progress", repeatCount } : { kind: "continue", repeatCount };
  }

  snapshot(): RetryState {
    return { ...this.state };
  }

  restore(state: RetryState): void {
    this.restoredStates.push({ ...state });
    this.state = { ...state };
  }
}

class InMemoryMemoryStore implements MemoryStore {
  readonly checkpoints: MemoryCheckpoint[] = [];

  constructor(private readonly context: ContextMessage[] = []) {}

  async loadContext(): Promise<ContextMessage[]> {
    return [...this.context];
  }

  async appendCheckpoint(checkpoint: MemoryCheckpoint): Promise<void> {
    this.checkpoints.push(checkpoint);
  }
}

class InMemoryTraceStore implements TraceStore {
  private readonly byRun = new Map<string, TraceEntry[]>();

  async append(runId: string, entry: TraceEntry): Promise<void> {
    this.byRun.set(runId, [...(this.byRun.get(runId) ?? []), entry]);
  }

  async read(runId: string): Promise<TraceEntry[]> {
    return this.entries(runId);
  }

  entries(runId: string): TraceEntry[] {
    return this.byRun.get(runId) ?? [];
  }
}

class InMemoryApprovalStore implements ApprovalStore {
  private readonly requests = new Map<string, ApprovalRequest>();

  async saveApproval(request: ApprovalRequest): Promise<void> {
    this.requests.set(request.runId, request);
  }

  async markApproved(runId: string, approvalId: string): Promise<void> {
    this.assertGeneration(runId, approvalId);
  }

  async markRejected(runId: string, approvalId: string): Promise<void> {
    this.assertGeneration(runId, approvalId);
  }

  async loadApproval(runId: string): Promise<{ status: "pending"; request: ApprovalRequest }> {
    const request = this.requests.get(runId);
    if (!request) {
      throw new Error(`Approval not found: ${runId}`);
    }
    return { status: "pending", request };
  }

  private assertGeneration(runId: string, approvalId: string): void {
    if (this.requests.get(runId)?.approvalId !== approvalId) {
      throw new Error(`Approval generation mismatch for run ${runId}.`);
    }
  }
}

class FailingApprovalStore implements ApprovalStore {
  async saveApproval(): Promise<void> {}

  async markApproved(): Promise<void> {
    throw Object.assign(new Error("Approval store unavailable."), { code: "approval_store_unavailable" });
  }

  async markRejected(): Promise<void> {
    throw Object.assign(new Error("Approval store unavailable."), { code: "approval_store_unavailable" });
  }

  async loadApproval(): Promise<never> {
    throw Object.assign(new Error("Approval store unavailable."), { code: "approval_store_unavailable" });
  }
}

class ApproveFailingApprovalStore implements ApprovalStore {
  private request: ApprovalRequest | undefined;

  async saveApproval(request: ApprovalRequest): Promise<void> {
    this.request = request;
  }

  async loadApproval(runId: string): Promise<{ status: "pending"; request: ApprovalRequest }> {
    if (this.request?.runId !== runId) {
      throw new Error(`Approval not found: ${runId}`);
    }
    return { status: "pending", request: this.request };
  }

  async markApproved(): Promise<void> {
    throw Object.assign(new Error("Approval store unavailable."), { code: "approval_store_unavailable" });
  }

  async markRejected(): Promise<void> {}
}

class StatefulApprovalStore implements ApprovalStore {
  private stored: { status: "pending" | "approved" | "rejected"; request: ApprovalRequest } | undefined;

  async saveApproval(request: ApprovalRequest): Promise<void> {
    this.stored = { status: "pending", request };
  }

  async loadApproval(runId: string): Promise<{ status: "pending" | "approved" | "rejected"; request: ApprovalRequest }> {
    if (this.stored?.request.runId !== runId) {
      throw new Error(`Approval not found: ${runId}`);
    }
    return this.stored;
  }

  async markApproved(runId: string, approvalId: string): Promise<void> {
    this.update(runId, approvalId, "approved");
  }

  async markRejected(runId: string, approvalId: string): Promise<void> {
    this.update(runId, approvalId, "rejected");
  }

  private update(runId: string, approvalId: string, status: "pending" | "approved" | "rejected"): void {
    if (this.stored?.request.runId !== runId || this.stored.request.approvalId !== approvalId) {
      throw new Error(`Approval generation mismatch for run ${runId}.`);
    }
    this.stored = { ...this.stored, status };
  }
}

class InMemorySnapshotStore implements RunSnapshotStore {
  private readonly snapshots = new Map<string, import("../../src/types.js").PendingRunSnapshot>();
  private readonly claims = new Set<string>();

  async save(snapshot: import("../../src/types.js").PendingRunSnapshot): Promise<void> {
    this.snapshots.set(snapshot.runId, snapshot);
  }

  async load(runId: string): Promise<import("../../src/types.js").PendingRunSnapshot> {
    const snapshot = this.snapshots.get(runId);
    if (!snapshot) {
      throw new Error(`Run snapshot not found: ${runId}`);
    }
    return snapshot;
  }

  async acquireClaim(runId: string): Promise<void> {
    if (this.claims.has(runId)) {
      throw new Error(`Run snapshot already claimed: ${runId}`);
    }
    this.claims.add(runId);
  }

  async consume(runId: string, approvalId: string): Promise<import("../../src/types.js").PendingRunSnapshot> {
    const snapshot = await this.load(runId);
    if (snapshot.approvalId !== approvalId) {
      throw new Error(`Run snapshot approval generation mismatch: ${runId}`);
    }
    this.snapshots.delete(runId);
    return snapshot;
  }

  async releaseClaim(runId: string): Promise<void> {
    this.claims.delete(runId);
  }

  async delete(runId: string): Promise<void> {
    this.snapshots.delete(runId);
  }
}

class ConsumeFailingSnapshotStore extends InMemorySnapshotStore {
  override async consume(): Promise<import("../../src/types.js").PendingRunSnapshot> {
    throw new Error("Snapshot consume failed.");
  }
}

async function temporaryRoot(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-core-"));
  tempRoots.push(root);
  return root;
}

function traceStopReasons(core: HarnessCore, runId: string): RunStopReason[] {
  const dependencies = (core as unknown as { dependencies: { trace: InMemoryTraceStore } }).dependencies;
  return dependencies.trace.entries(runId).flatMap((entry) => entry.stopReason === undefined ? [] : [entry.stopReason]);
}
