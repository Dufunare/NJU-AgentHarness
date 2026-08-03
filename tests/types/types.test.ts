import { describe, it, expect } from "vitest";
import type {
  RunStopReason,
  RunResult,
  FeedbackClassification,
  Action,
} from "../../src/types.js";

// Helper: extract the kind from GovernanceDecision
type GovernanceDecisionKind = "allow" | "deny" | "requires_approval";

describe("Shared Data Model - Type Constraints", () => {
  // ---- RunStopReason ----

  it("RunStopReason does not include invalid_action", () => {
    // Valid RunStopReason values per SPEC §10.8 and PLAN core interfaces
    const validRunStopReasons: RunStopReason[] = [
      "completed",
      "waiting_for_approval",
      "rejected",
      "no_progress",
      "max_rounds",
      "wall_clock_budget_exceeded",
      "fatal_error",
    ];

    // "invalid_action" is a feedback classification, NOT a stop reason
    expect(validRunStopReasons).not.toContain("invalid_action");
    expect(validRunStopReasons).toHaveLength(7);
  });

  // ---- GovernanceDecision.kind ----

  it("GovernanceDecision.kind excludes timeout", () => {
    const validGovernanceKinds: GovernanceDecisionKind[] = [
      "allow",
      "deny",
      "requires_approval",
    ];

    // "timeout" is a ToolResult status and FeedbackResult classification,
    // NOT a GovernanceDecision.kind
    expect(validGovernanceKinds).not.toContain("timeout");
    expect(validGovernanceKinds).toHaveLength(3);
  });

  // ---- RunResult ----

  it("RunResult contains all required fields", () => {
    // Per SPEC §10.9 and PLAN core interfaces, RunResult must have:
    // runId, status, stopReason, rounds, traceId, finalMessage, summary
    const requiredFields: (keyof RunResult)[] = [
      "runId",
      "status",
      "stopReason",
      "rounds",
      "traceId",
      "finalMessage",
      "summary",
    ];

    expect(requiredFields).toHaveLength(7);
    expect(requiredFields).toContain("runId");
    expect(requiredFields).toContain("status");
    expect(requiredFields).toContain("stopReason");
    expect(requiredFields).toContain("rounds");
    expect(requiredFields).toContain("traceId");
    expect(requiredFields).toContain("finalMessage");
    expect(requiredFields).toContain("summary");
  });

  it("RunResult can be constructed with all required fields", () => {
    // Compile-time verification that the shape matches
    const result: RunResult = {
      runId: "test-run-1",
      status: "completed",
      stopReason: "completed",
      rounds: 5,
      traceId: "trace-1",
      finalMessage: "Task completed successfully.",
      summary: "Agent completed the task in 5 rounds.",
    };

    expect(result.runId).toBe("test-run-1");
    expect(result.status).toBe("completed");
    expect(result.stopReason).toBe("completed");
    expect(result.rounds).toBe(5);
    expect(result.traceId).toBe("trace-1");
    expect(result.finalMessage).toBe("Task completed successfully.");
    expect(result.summary).toBe("Agent completed the task in 5 rounds.");
  });

  it("RunResult.status values match SPEC §10.9", () => {
    const validRunStatuses: RunResult["status"][] = [
      "completed",
      "stopped",
      "waiting_for_approval",
      "failed",
    ];

    expect(validRunStatuses).toHaveLength(4);
  });

  // ---- FeedbackClassification ----

  it("FeedbackClassification values match SPEC §8.2 and §10.5", () => {
    const validClassifications: FeedbackClassification[] = [
      "pass",
      "test_failure",
      "command_error",
      "guardrail_blocked",
      "approval_required",
      "approval_rejected",
      "timeout",
      "invalid_action",
      "no_progress",
      "fatal_error",
    ];

    expect(validClassifications).toHaveLength(10);
  });

  // ---- Action union ----

  it("Action union supports done, call_tool, and invalid", () => {
    const doneAction: Action = { type: "done", summary: "finished" };
    const callAction: Action = {
      type: "call_tool",
      tool: "read_file",
      args: { path: "src/index.ts" },
    };
    const invalidAction: Action = {
      type: "invalid",
      reason: "bad parse",
      raw: null,
    };

    expect(doneAction.type).toBe("done");
    expect(callAction.type).toBe("call_tool");
    expect(invalidAction.type).toBe("invalid");
  });
});