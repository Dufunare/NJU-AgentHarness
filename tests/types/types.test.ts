import { describe, expect, test } from "vitest";
import type { GovernanceDecision, RunResult, RunStopReason } from "../../src/types.js";

type GovernanceKind = GovernanceDecision["kind"];

// @ts-expect-error invalid_action is feedback, not a stop reason.
const invalidStop: RunStopReason = "invalid_action";

// @ts-expect-error timeout is a tool result, not a governance decision kind.
const invalidGovernance: GovernanceKind = "timeout";

const validResult = {
  runId: "run-1",
  status: "completed",
  stopReason: "completed",
  rounds: 1,
  traceId: "trace-1",
  finalMessage: "done",
  summary: "done",
} satisfies RunResult;

describe("shared harness type contracts", () => {
  test("accepts a valid run result shape at runtime", () => {
    expect(validResult.stopReason).toBe("completed");
  });
});
