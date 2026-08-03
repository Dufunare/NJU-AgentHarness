// ============================================================
// Coding Agent Harness V0 — Shared Data Model
// Derived from SPEC.md §10 and PLAN.md Core Interfaces
// ============================================================

// ---- Tool Names ----

export type ToolName = "read_file" | "write_file" | "run_command" | "run_tests";

// ---- Context ----

export type ContextMessage = {
  role: "system" | "memory" | "user" | "assistant" | "tool" | "feedback";
  content: string;
};

// ---- Configuration ----

export type HarnessConfig = {
  workspaceRoot: string;
  enabledTools: ToolName[];
  testCommand: string;
  commandTimeoutMs: number;
  maxRounds: number;
  wallClockBudgetMs: number;
  feedbackRetryPolicy: { noProgressThreshold: number };
  outputLimits: { stdoutChars: number; stderrChars: number; fileContentChars: number };
  approvalPolicy: { requireApprovalCommands: string[] };
  llm:
    | { provider: "scripted_mock"; mockScriptPath: string }
    | { provider: "openai_compatible"; baseUrl: string; model: string; credentialRef: string; timeoutMs: number };
  memory: { path: string };
  trace: { path: string };
};

// ---- Tool Arguments ----

export type ToolArgs =
  | { tool: "read_file"; args: { path: string } }
  | { tool: "write_file"; args: { path: string; content: string } }
  | { tool: "run_command"; args: { command: string } }
  | { tool: "run_tests"; args: Record<string, never> };

// ---- LLM ----

export type LlmInput = {
  context: ContextMessage[];
  toolMenu: ToolName[];
};

export type LlmOutput = {
  message: string;
  action: unknown;
  raw: unknown;
};

export interface LLMProvider {
  next(input: LlmInput): Promise<LlmOutput>;
}

// ---- Actions ----

export type Action =
  | { type: "done"; summary: string }
  | ({ type: "call_tool" } & ToolArgs)
  | { type: "invalid"; reason: string; raw: unknown };

// ---- Agent Decision ----

export type AgentDecision = {
  round: number;
  message: string;
  action: Action;
  raw: unknown;
};

export function parseAgentResponse(
  _output: LlmOutput,
  _enabledTools: ToolName[],
  _round: number,
): AgentDecision {
  // Stub — implemented in Task 3
  throw new Error("parseAgentResponse not yet implemented");
}

// ---- Governance ----

export type GovernanceDecision =
  | { kind: "allow"; reason: string }
  | { kind: "deny"; classification: "guardrail_blocked"; reason: string }
  | {
      kind: "requires_approval";
      classification: "approval_required";
      reason: string;
      approvalRequest: ApprovalRequest;
    };

export type ApprovalRequest = {
  runId: string;
  action: Extract<Action, { type: "call_tool" }>;
  reason: string;
};

// ---- Run State ----

export type RunState = {
  runId: string;
  round: number;
  elapsedMs: number;
  traceId: string;
};

// ---- Tool Result ----

export type ToolResult = {
  tool: ToolName;
  status: "success" | "failure" | "timeout";
  content?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  durationMs: number;
};

// ---- Sensor Report ----

export type SensorReport = {
  status: "pass" | "failure" | "timeout";
  exitCode: number | null;
  failedTests: string[];
  errorSummary: string;
  stdoutExcerpt: string;
  stderrExcerpt: string;
};

// ---- Feedback ----

export type FeedbackClassification =
  | "pass"
  | "test_failure"
  | "command_error"
  | "guardrail_blocked"
  | "approval_required"
  | "approval_rejected"
  | "timeout"
  | "invalid_action"
  | "no_progress"
  | "fatal_error";

export type FeedbackResult = {
  classification: FeedbackClassification;
  severity: "info" | "warning" | "error";
  summary: string;
  retryRecommendation: "continue" | "retry" | "stop" | "wait_for_approval";
  contextMessage: string;
  fingerprint: string;
};

export type FeedbackInput = {
  action: Action;
  toolResult?: ToolResult;
  governanceDecision?: GovernanceDecision;
  sensorReport?: SensorReport;
};

export type NoProgressDecision =
  | { kind: "continue"; repeatCount: number }
  | { kind: "stop"; classification: "no_progress"; repeatCount: number };

export type RetryState = {
  lastFingerprint?: string;
  repeatCount: number;
};

// ---- Run Lifecycle ----

export type RunStopReason =
  | "completed"
  | "waiting_for_approval"
  | "rejected"
  | "no_progress"
  | "max_rounds"
  | "wall_clock_budget_exceeded"
  | "fatal_error";

export type RunResult = {
  runId: string;
  status: "completed" | "stopped" | "waiting_for_approval" | "failed";
  stopReason: RunStopReason;
  rounds: number;
  traceId: string;
  finalMessage?: string;
  summary: string;
};

export type PendingRunSnapshot = {
  runId: string;
  goal: string;
  round: number;
  context: ContextMessage[];
  pendingAction: Extract<Action, { type: "call_tool" }>;
  elapsedMs: number;
  retryState: RetryState;
  traceId: string;
  providerConfigRef: string;
};

// ---- Memory ----

export type MemoryCheckpoint = {
  runId: string;
  traceId: string;
  stopReason: RunStopReason;
  summary: string;
};

// ---- Trace ----

export type TraceEntry = {
  round: number;
  decision?: AgentDecision;
  governanceDecision?: GovernanceDecision;
  toolResult?: ToolResult;
  feedbackResult?: FeedbackResult;
  approvalState?: "none" | "pending" | "approved" | "rejected";
  stopReason?: RunStopReason;
  timestamp: string;
};

// ---- Engine Interfaces ----

export interface ToolRegistry {
  dispatch(
    action: Extract<Action, { type: "call_tool" }>,
    config: HarnessConfig,
  ): Promise<ToolResult>;
}

export interface GovernanceEngine {
  evaluate(action: Action, state: RunState): Promise<GovernanceDecision>;
}

export interface FeedbackEngine {
  classify(input: FeedbackInput): FeedbackResult;
  recordProgress(fingerprint: string): NoProgressDecision;
  snapshot(): RetryState;
  restore(state: RetryState): void;
}

export interface MemoryStore {
  loadContext(): Promise<ContextMessage[]>;
  appendCheckpoint(checkpoint: MemoryCheckpoint): Promise<void>;
}

export interface TraceStore {
  append(runId: string, entry: TraceEntry): Promise<void>;
  read(runId: string): Promise<TraceEntry[]>;
}

export interface ApprovalStore {
  saveApproval(request: ApprovalRequest): Promise<void>;
  markApproved(runId: string): Promise<void>;
  markRejected(runId: string): Promise<void>;
}

export interface RunSnapshotStore {
  save(snapshot: PendingRunSnapshot): Promise<void>;
  load(runId: string): Promise<PendingRunSnapshot>;
  delete(runId: string): Promise<void>;
}

// ---- Harness Core ----

export class HarnessCore {
  constructor(_options: {
    config: HarnessConfig;
    llm: LLMProvider;
    tools: ToolRegistry;
    governance: GovernanceEngine;
    feedback: FeedbackEngine;
    memory: MemoryStore;
    trace: TraceStore;
    approvals: ApprovalStore;
    snapshots: RunSnapshotStore;
  }) {
    // Stub — implemented in Task 8
  }

  async run(_goal: string): Promise<RunResult> {
    throw new Error("HarnessCore.run not yet implemented");
  }

  async approvePendingAction(_runId: string): Promise<RunResult> {
    throw new Error("HarnessCore.approvePendingAction not yet implemented");
  }

  async rejectPendingAction(_runId: string): Promise<RunResult> {
    throw new Error("HarnessCore.rejectPendingAction not yet implemented");
  }
}