import { randomUUID } from "node:crypto";

import { buildContext } from "./context.js";
import { buildSensorReport } from "../feedback/processSensor.js";
import { parseAgentResponse } from "../llm/actionParser.js";
import type {
  Action,
  AgentDecision,
  ApprovalStore,
  ContextMessage,
  FeedbackEngine,
  FeedbackResult,
  GovernanceDecision,
  GovernanceEngine,
  HarnessConfig,
  LLMProvider,
  MemoryStore,
  PendingRunSnapshot,
  RetryState,
  RunResult,
  RunSnapshotStore,
  RunState,
  RunStopReason,
  ToolRegistry,
  ToolResult,
  TraceStore,
} from "../types.js";

export type HarnessCoreDependencies = {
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

type ActiveRun = {
  runId: string;
  traceId: string;
  goal: string;
  round: number;
  startedAt: number;
  context: ContextMessage[];
};

type TraceEntryInput = Omit<import("../types.js").TraceEntry, "timestamp">;
type GuardStopReason = "no_progress" | "max_rounds" | "wall_clock_budget_exceeded";

export class HarnessCore {
  constructor(private readonly dependencies: HarnessCoreDependencies) {}

  async run(goal: string): Promise<RunResult> {
    const active: ActiveRun = {
      runId: randomUUID(),
      traceId: randomUUID(),
      goal,
      round: 0,
      startedAt: Date.now(),
      context: [],
    };

    try {
      const memory = await this.dependencies.memory.loadContext();
      active.context = buildContext(this.dependencies.config, memory, goal);
      return await this.continueRun(active);
    } catch (error) {
      return this.fatal(active, error);
    }
  }

  async approvePendingAction(runId: string): Promise<RunResult> {
    let active: ActiveRun | undefined;
    try {
      await this.dependencies.approvals.markApproved(runId);
      const snapshot = await this.dependencies.snapshots.load(runId);
      this.dependencies.feedback.restore(snapshot.retryState);
      active = activeFromSnapshot(snapshot);

      const toolResult = await this.dependencies.tools.dispatch(snapshot.pendingAction, this.dependencies.config);
      const feedback = this.classifyToolFeedback(snapshot.pendingAction, toolResult);
      active.context.push(toolMessage(toolResult), feedbackMessage(feedback));
      const progress = this.dependencies.feedback.recordProgress(feedback.fingerprint);
      await this.appendTrace(active, {
        round: active.round,
        toolResult,
        feedbackResult: progress.kind === "stop" ? noProgressFeedback(feedback) : feedback,
        approvalState: "approved",
        ...(progress.kind === "stop" ? { stopReason: "no_progress" as const } : {}),
      });

      const result = progress.kind === "stop" ? await this.stop(active, "no_progress") : await this.continueRun(active);
      await this.dependencies.snapshots.delete(runId);
      return result;
    } catch (error) {
      if (active !== undefined) {
        try {
          await this.dependencies.snapshots.delete(runId);
        } catch {
          // Preserve the original continuation failure.
        }
      }
      return this.fatal(active ?? inactiveRun(runId), error);
    }
  }

  async rejectPendingAction(runId: string): Promise<RunResult> {
    let active: ActiveRun | undefined;
    try {
      await this.dependencies.approvals.markRejected(runId);
      const snapshot = await this.dependencies.snapshots.load(runId);
      active = activeFromSnapshot(snapshot);
      const feedback = approvalRejectedFeedback(snapshot.pendingAction);
      active.context.push(feedbackMessage(feedback));
      await this.appendTrace(active, {
        round: active.round,
        feedbackResult: feedback,
        approvalState: "rejected",
        stopReason: "rejected",
      });
      await this.dependencies.snapshots.delete(runId);
      return this.result(active, "stopped", "rejected", "Approval was rejected.");
    } catch (error) {
      return this.fatal(active ?? inactiveRun(runId), error);
    }
  }

  private async continueRun(active: ActiveRun): Promise<RunResult> {
    while (true) {
      const guard = this.guardStop(active);
      if (guard !== undefined) {
        return this.stop(active, guard);
      }

      const nextRound = active.round + 1;
      const output = await this.dependencies.llm.next({ context: active.context, toolMenu: this.dependencies.config.enabledTools });
      const decision = parseAgentResponse(output, this.dependencies.config.enabledTools, nextRound);
      active.round = nextRound;

      const action = decision.action;
      if (action.type === "done") {
        await this.appendTrace(active, { round: active.round, decision, stopReason: "completed" });
        return this.complete(active, decision);
      }

      if (action.type === "invalid") {
        const feedback = this.dependencies.feedback.classify({ action });
        active.context.push(feedbackMessage(feedback));
        const progress = this.dependencies.feedback.recordProgress(feedback.fingerprint);
        const finalFeedback = progress.kind === "stop" ? noProgressFeedback(feedback) : feedback;
        await this.appendTrace(active, {
          round: active.round,
          decision,
          feedbackResult: finalFeedback,
          ...(progress.kind === "stop" ? { stopReason: "no_progress" as const } : {}),
        });
        if (progress.kind === "stop") {
          return this.result(active, "stopped", "no_progress", finalFeedback.summary);
        }
        continue;
      }

      const governance = await this.dependencies.governance.evaluate(action, this.runState(active));
      if (governance.kind === "requires_approval") {
        return this.waitForApproval(active, decision, action, governance);
      }
      if (governance.kind === "deny") {
        const feedback = this.dependencies.feedback.classify({ action, governanceDecision: governance });
        active.context.push(feedbackMessage(feedback));
        this.dependencies.feedback.recordProgress(feedback.fingerprint);
        await this.appendTrace(active, { round: active.round, decision, governanceDecision: governance, feedbackResult: feedback });
        continue;
      }

      const toolResult = await this.dependencies.tools.dispatch(action, this.dependencies.config);
      const feedback = this.classifyToolFeedback(action, toolResult);
      active.context.push(toolMessage(toolResult), feedbackMessage(feedback));
      const progress = this.dependencies.feedback.recordProgress(feedback.fingerprint);
      const finalFeedback = progress.kind === "stop" ? noProgressFeedback(feedback) : feedback;
      await this.appendTrace(active, {
        round: active.round,
        decision,
        governanceDecision: governance,
        toolResult,
        feedbackResult: finalFeedback,
        ...(progress.kind === "stop" ? { stopReason: "no_progress" as const } : {}),
      });
      if (progress.kind === "stop") {
        return this.result(active, "stopped", "no_progress", finalFeedback.summary);
      }
    }
  }

  private async waitForApproval(
    active: ActiveRun,
    decision: AgentDecision,
    pendingAction: Extract<Action, { type: "call_tool" }>,
    governance: Extract<GovernanceDecision, { kind: "requires_approval" }>,
  ): Promise<RunResult> {
    const feedback = this.dependencies.feedback.classify({ action: pendingAction, governanceDecision: governance });
    active.context.push(feedbackMessage(feedback));
    this.dependencies.feedback.recordProgress(feedback.fingerprint);
    const snapshot: PendingRunSnapshot = {
      runId: active.runId,
      goal: active.goal,
      round: active.round,
      context: active.context,
      pendingAction,
      elapsedMs: this.elapsed(active),
      retryState: this.dependencies.feedback.snapshot(),
      traceId: active.traceId,
      providerConfigRef: this.providerConfigRef(),
    };
    await this.dependencies.approvals.saveApproval(governance.approvalRequest);
    await this.dependencies.snapshots.save(snapshot);
    await this.appendTrace(active, {
      round: active.round,
      decision,
      governanceDecision: governance,
      feedbackResult: feedback,
      approvalState: "pending",
      stopReason: "waiting_for_approval",
    });
    return this.result(active, "waiting_for_approval", "waiting_for_approval", feedback.summary);
  }

  private classifyToolFeedback(action: Extract<Action, { type: "call_tool" }>, toolResult: ToolResult): FeedbackResult {
    return this.dependencies.feedback.classify({
      action,
      toolResult,
      sensorReport: buildSensorReport(toolResult, this.dependencies.config.outputLimits),
    });
  }

  private guardStop(active: ActiveRun): GuardStopReason | undefined {
    if (active.round >= this.dependencies.config.maxRounds) {
      return "max_rounds";
    }
    if (this.elapsed(active) >= this.dependencies.config.wallClockBudgetMs) {
      return "wall_clock_budget_exceeded";
    }
    return undefined;
  }

  private async stop(active: ActiveRun, stopReason: GuardStopReason): Promise<RunResult> {
    await this.appendTrace(active, { round: active.round, stopReason });
    return this.result(active, "stopped", stopReason, summaryForStop(stopReason));
  }

  private async complete(active: ActiveRun, decision: AgentDecision): Promise<RunResult> {
    const summary = decision.action.type === "done" ? decision.action.summary : "Completed.";
    await this.dependencies.memory.appendCheckpoint({ runId: active.runId, traceId: active.traceId, stopReason: "completed", summary });
    return this.result(active, "completed", "completed", summary, decision.message);
  }

  private async fatal(active: ActiveRun, error: unknown): Promise<RunResult> {
    const message = error instanceof Error ? error.message : "Unexpected fatal error.";
    const feedback = fatalErrorFeedback(message);
    try {
      await this.appendTrace(active, { round: active.round, feedbackResult: feedback, stopReason: "fatal_error" });
    } catch {
      // A failed trace store must not prevent a failed run result.
    }
    return this.result(active, "failed", "fatal_error", message);
  }

  private runState(active: ActiveRun): RunState {
    return { runId: active.runId, round: active.round, elapsedMs: this.elapsed(active), traceId: active.traceId };
  }

  private elapsed(active: ActiveRun): number {
    return Math.max(0, Date.now() - active.startedAt);
  }

  private async appendTrace(active: ActiveRun, entry: TraceEntryInput): Promise<void> {
    await this.dependencies.trace.append(active.runId, { ...entry, timestamp: new Date().toISOString() });
  }

  private result(
    active: ActiveRun,
    status: RunResult["status"],
    stopReason: RunStopReason,
    summary: string,
    finalMessage?: string,
  ): RunResult {
    return {
      runId: active.runId,
      status,
      stopReason,
      rounds: active.round,
      traceId: active.traceId,
      ...(finalMessage === undefined ? {} : { finalMessage }),
      summary,
    };
  }

  private providerConfigRef(): string {
    return this.dependencies.config.llm.provider;
  }
}

function activeFromSnapshot(snapshot: PendingRunSnapshot): ActiveRun {
  return {
    runId: snapshot.runId,
    traceId: snapshot.traceId,
    goal: snapshot.goal,
    round: snapshot.round,
    startedAt: Date.now() - snapshot.elapsedMs,
    context: [...snapshot.context],
  };
}

function inactiveRun(runId: string): ActiveRun {
  return { runId, traceId: randomUUID(), goal: "", round: 0, startedAt: Date.now(), context: [] };
}

function toolMessage(toolResult: ToolResult): ContextMessage {
  return { role: "tool", content: JSON.stringify(toolResult) };
}

function feedbackMessage(feedback: FeedbackResult): ContextMessage {
  return { role: "feedback", content: JSON.stringify(feedback) };
}

function noProgressFeedback(feedback: FeedbackResult): FeedbackResult {
  return {
    ...feedback,
    classification: "no_progress",
    severity: "warning",
    summary: "Repeated action produced no progress.",
    retryRecommendation: "stop",
    contextMessage: "NO_PROGRESS: Repeated action produced no progress.",
  };
}

function approvalRejectedFeedback(action: Extract<Action, { type: "call_tool" }>): FeedbackResult {
  return {
    classification: "approval_rejected",
    severity: "error",
    summary: "Approval was rejected.",
    retryRecommendation: "stop",
    contextMessage: "APPROVAL_REJECTED: Approval was rejected.",
    fingerprint: `approval_rejected:${JSON.stringify(action)}`,
  };
}

function fatalErrorFeedback(message: string): FeedbackResult {
  return {
    classification: "fatal_error",
    severity: "error",
    summary: message,
    retryRecommendation: "stop",
    contextMessage: `FATAL_ERROR: ${message}`,
    fingerprint: `fatal_error:${message}`,
  };
}

function summaryForStop(stopReason: GuardStopReason): string {
  switch (stopReason) {
    case "no_progress":
      return "Repeated action produced no progress.";
    case "max_rounds":
      return "Maximum rounds reached.";
    case "wall_clock_budget_exceeded":
      return "Wall-clock budget exceeded.";
  }
}
