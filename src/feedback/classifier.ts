import { buildFingerprint } from "./fingerprint.js";
import type { FeedbackClassification, FeedbackInput, FeedbackResult } from "../types.js";

export type FeedbackClassifierInput = FeedbackInput;

const behavior: Record<FeedbackClassification, Pick<FeedbackResult, "severity" | "retryRecommendation">> = {
  pass: { severity: "info", retryRecommendation: "continue" },
  test_failure: { severity: "warning", retryRecommendation: "retry" },
  command_error: { severity: "warning", retryRecommendation: "retry" },
  timeout: { severity: "warning", retryRecommendation: "retry" },
  guardrail_blocked: { severity: "error", retryRecommendation: "stop" },
  approval_required: { severity: "info", retryRecommendation: "wait_for_approval" },
  approval_rejected: { severity: "error", retryRecommendation: "stop" },
  invalid_action: { severity: "warning", retryRecommendation: "retry" },
  no_progress: { severity: "warning", retryRecommendation: "stop" },
  fatal_error: { severity: "error", retryRecommendation: "stop" },
};

export function classifyFeedback(input: FeedbackClassifierInput): FeedbackResult {
  const classification = classify(input);
  const summary = summaryFor(classification, input);
  const token = classification.toUpperCase();

  return {
    classification,
    ...behavior[classification],
    summary,
    contextMessage: `${token}: ${summary}`,
    fingerprint: buildFingerprint(input),
  };
}

function classify(input: FeedbackClassifierInput): FeedbackClassification {
  if (input.terminal !== undefined) {
    return input.terminal.kind;
  }
  if (input.governanceDecision?.kind === "deny") {
    return "guardrail_blocked";
  }
  if (input.governanceDecision?.kind === "requires_approval") {
    return "approval_required";
  }
  if (input.action.type === "invalid") {
    return "invalid_action";
  }
  if (input.toolResult?.status === "timeout" || input.sensorReport?.status === "timeout") {
    return "timeout";
  }
  if (input.sensorReport?.status === "failure") {
    return input.action.type === "call_tool" && input.action.tool === "run_tests" ? "test_failure" : "command_error";
  }
  if (input.toolResult?.status === "failure") {
    return input.action.type === "call_tool" && input.action.tool === "run_tests" ? "test_failure" : "command_error";
  }
  return "pass";
}

function summaryFor(classification: FeedbackClassification, input: FeedbackClassifierInput): string {
  if (classification === "test_failure" || classification === "command_error" || classification === "timeout") {
    return input.sensorReport?.errorSummary ?? (classification === "timeout" ? "Process timed out." : "Command failed.");
  }
  if (classification === "guardrail_blocked" || classification === "approval_required") {
    return input.governanceDecision?.reason ?? "Action requires review.";
  }
  if (classification === "invalid_action" && input.action.type === "invalid") {
    return input.action.reason;
  }
  if (classification === "approval_rejected") {
    return "Approval was rejected.";
  }
  if (classification === "no_progress") {
    return "Repeated action produced no progress.";
  }
  if (classification === "fatal_error") {
    return input.terminal?.kind === "fatal_error" ? input.terminal.message : "Unexpected fatal error.";
  }
  return "Action completed.";
}
