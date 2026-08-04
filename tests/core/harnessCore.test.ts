import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";

import { FileApprovalStore } from "../../src/approvals/approvalStore.js";
import { FileRunSnapshotStore } from "../../src/approvals/runSnapshotStore.js";
import { buildContext } from "../../src/core/context.js";
import { HarnessCore } from "../../src/core/harnessCore.js";
import { classifyFeedback } from "../../src/feedback/classifier.js";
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
  RunSnapshotStore,
  RunState,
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

  test("claims a pending approval before dispatch so concurrent approval cannot execute it twice", async () => {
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
    const [firstResult, duplicateResult] = await Promise.all([firstApproval, duplicateApproval]);

    expect(firstResult).toMatchObject({ status: "completed", stopReason: "completed" });
    expect(duplicateResult).toMatchObject({ status: "failed", stopReason: "fatal_error" });
    expect(tools.actions).toHaveLength(1);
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

  test("does not let a stale approval generation execute a later pending action", async () => {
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
    });
    const core = createCore({
      llm: new ScriptedMockLLM([{ respond: doneOutput("Should remain pending.") }]),
      approvals,
      snapshots,
      tools,
    });

    const result = await core.approvePendingAction(runId, "approval-a");

    expect(result).toMatchObject({ status: "failed", stopReason: "fatal_error" });
    expect(tools.actions).toEqual([]);
    await expect(snapshots.load(runId)).resolves.toMatchObject({ approvalId, pendingAction });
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

  private assertGeneration(runId: string, approvalId: string): void {
    if (this.requests.get(runId)?.approvalId !== approvalId) {
      throw new Error(`Approval generation mismatch for run ${runId}.`);
    }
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

  async claim(runId: string, approvalId: string): Promise<import("../../src/types.js").PendingRunSnapshot> {
    if (this.claims.has(runId)) {
      throw new Error(`Run snapshot already claimed: ${runId}`);
    }
    this.claims.add(runId);
    try {
      const snapshot = await this.load(runId);
      if (snapshot.approvalId !== approvalId) {
        throw new Error(`Run snapshot approval generation mismatch: ${runId}`);
      }
      this.snapshots.delete(runId);
      return snapshot;
    } catch (error) {
      this.claims.delete(runId);
      throw error;
    }
  }

  async releaseClaim(runId: string): Promise<void> {
    this.claims.delete(runId);
  }

  async delete(runId: string): Promise<void> {
    this.snapshots.delete(runId);
  }
}

async function temporaryRoot(): Promise<string> {
  const root = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-core-"));
  tempRoots.push(root);
  return root;
}
