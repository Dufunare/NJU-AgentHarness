import { describe, expect, test } from "vitest";

import { classifyFeedback } from "../../src/feedback/classifier.js";
import { buildFingerprint } from "../../src/feedback/fingerprint.js";
import { buildSensorReport } from "../../src/feedback/processSensor.js";
import { NoProgressTracker } from "../../src/feedback/retryPolicy.js";
import type { Action, ToolResult } from "../../src/types.js";

const outputLimits = { stdoutChars: 24, stderrChars: 24, fileContentChars: 100 };
const runTests: Action = { type: "call_tool", tool: "run_tests", args: {} };
const command: Action = { type: "call_tool", tool: "run_command", args: { command: "npm.cmd test" } };

describe("process sensor", () => {
  test("reports a passing test run", () => {
    expect(buildSensorReport(result({ tool: "run_tests", stdout: "3 passed\n" }), outputLimits)).toEqual({
      status: "pass",
      exitCode: 0,
      failedTests: [],
      errorSummary: "Tests passed.",
      stdoutExcerpt: "3 passed\n",
      stderrExcerpt: "",
    });
  });

  test("extracts failed test names and stable failure summary", () => {
    expect(
      buildSensorReport(
        result({
          tool: "run_tests",
          status: "failure",
          exitCode: 1,
          stdout: " FAIL  tests/unit/math.test.ts > sums values\nExpected: 4\nReceived: 3\n",
        }),
        outputLimits,
      ),
    ).toMatchObject({
      status: "failure",
      failedTests: ["tests/unit/math.test.ts > sums values"],
      errorSummary: "1 test failed: tests/unit/math.test.ts > sums values.",
    });
  });

  test("counts Jest bullet failures instead of suite headers", () => {
    expect(
      buildSensorReport(
        result({
          tool: "run_tests",
          status: "failure",
          exitCode: 1,
          stdout: [
            "FAIL  tests/unit/math.test.ts",
            "  ● math helpers › sums values",
            "",
            "    Expected: 4",
            "    Received: 3",
          ].join("\n"),
        }),
        outputLimits,
      ),
    ).toMatchObject({
      failedTests: ["math helpers › sums values"],
      errorSummary: "1 test failed: math helpers › sums values.",
    });
  });

  test("uses stable failure summary when exit code is omitted", () => {
    const failedWithoutExitCode = result({
      tool: "run_command",
      status: "failure",
      stderr: "failed without exit code",
    });
    delete failedWithoutExitCode.exitCode;

    expect(buildSensorReport(failedWithoutExitCode, outputLimits).errorSummary).toBe("Command failed.");
  });

  test("bounds output excerpts with the shared stable truncation marker", () => {
    const report = buildSensorReport(
      result({ tool: "run_command", stdout: "abcdefghijklmnopqrstuvwxyz", stderr: "0123456789abcdefghijklmnopqrstuvwxyz" }),
      { stdoutChars: 12, stderrChars: 10, fileContentChars: 100 },
    );

    expect(report.stdoutExcerpt).toBe("a[TRUNCATED]");
    expect(report.stderrExcerpt).toBe("[TRUNCATED");
  });
});

describe("feedback classification", () => {
  test.each([
    ["pass", { action: runTests, sensorReport: buildSensorReport(result({ tool: "run_tests" }), outputLimits) }, "pass", "info", "continue", "PASS"],
    ["test failure", { action: runTests, sensorReport: buildSensorReport(result({ tool: "run_tests", status: "failure", exitCode: 1, stdout: "FAIL x.test.ts > breaks\n" }), outputLimits) }, "test_failure", "warning", "retry", "TEST_FAILURE"],
    ["command error", { action: command, sensorReport: buildSensorReport(result({ tool: "run_command", status: "failure", exitCode: 2, stderr: "bad command" }), outputLimits) }, "command_error", "warning", "retry", "COMMAND_ERROR"],
    ["timeout", { action: command, toolResult: result({ tool: "run_command", status: "timeout", exitCode: null }) }, "timeout", "warning", "retry", "TIMEOUT"],
    ["guardrail blocked", { action: command, governanceDecision: { kind: "deny", classification: "guardrail_blocked", reason: "disallowed" } }, "guardrail_blocked", "error", "stop", "GUARDRAIL_BLOCKED"],
    ["approval required", { action: command, governanceDecision: { kind: "requires_approval", classification: "approval_required", reason: "review", approvalRequest: { runId: "run-1", action: command, reason: "review" } } }, "approval_required", "info", "wait_for_approval", "APPROVAL_REQUIRED"],
    ["approval rejected", { action: command, terminal: { kind: "approval_rejected" } }, "approval_rejected", "error", "stop", "APPROVAL_REJECTED"],
    ["invalid action", { action: { type: "invalid", reason: "schema invalid", raw: null } }, "invalid_action", "warning", "retry", "INVALID_ACTION"],
    ["no progress", { action: command, terminal: { kind: "no_progress" } }, "no_progress", "warning", "stop", "NO_PROGRESS"],
    ["fatal error", { action: command, terminal: { kind: "fatal_error", message: "provider offline" } }, "fatal_error", "error", "stop", "FATAL_ERROR"],
  ] as const)("classifies %s with fixed severity and stable context token", (_name, input, classification, severity, retryRecommendation, token) => {
    const feedback = classifyFeedback(input);

    expect(feedback.classification).toBe(classification);
    expect(feedback.severity).toBe(severity);
    expect(feedback.retryRecommendation).toBe(retryRecommendation);
    expect(feedback.contextMessage).toContain(token);
  });
});

describe("fingerprints and retry policy", () => {
  test("excludes transient metadata and temporary absolute paths from fingerprints", () => {
    const first = buildFingerprint({
      action: command,
      toolResult: result({ stdout: "Failure in C:\\Users\\agent\\AppData\\Local\\Temp\\run-a\\spec.ts", durationMs: 11 }),
      sensorReport: buildSensorReport(result({ status: "failure", stdout: "Failure in C:\\Users\\agent\\AppData\\Local\\Temp\\run-a\\spec.ts", durationMs: 11 }), outputLimits),
      runId: "run-a",
      timestamp: "2026-08-03T00:00:00.000Z",
      traceId: "trace-a",
    });
    const second = buildFingerprint({
      action: command,
      toolResult: result({ stdout: "Failure in C:\\Users\\agent\\AppData\\Local\\Temp\\run-b\\spec.ts", durationMs: 999 }),
      sensorReport: buildSensorReport(result({ status: "failure", stdout: "Failure in C:\\Users\\agent\\AppData\\Local\\Temp\\run-b\\spec.ts", durationMs: 999 }), outputLimits),
      runId: "run-b",
      timestamp: "2026-08-03T01:00:00.000Z",
      traceId: "trace-b",
    });

    expect(first).toBe(second);
  });

  test("excludes timestamp-like text from fingerprint text fields", () => {
    const first = buildFingerprint({
      action: {
        type: "call_tool",
        tool: "run_command",
        args: { command: "echo built at 2026-08-03T10:11:12.123Z" },
      },
      toolResult: result({
        tool: "run_command",
        status: "failure",
        stdout: "Started at 2026-08-03 10:11:12 and failed",
        stderr: "logged 2026/08/03 10:11:12",
        content: "trace timestamp 2026-08-03T10:11:12.123Z",
        exitCode: 1,
      }),
      sensorReport: {
        status: "failure",
        exitCode: 1,
        failedTests: [],
        errorSummary: "Failure at 2026-08-03T10:11:12.123Z",
        stdoutExcerpt: "Started at 2026-08-03 10:11:12 and failed",
        stderrExcerpt: "logged 2026/08/03 10:11:12",
      },
    });
    const second = buildFingerprint({
      action: {
        type: "call_tool",
        tool: "run_command",
        args: { command: "echo built at 2026-08-03T10:12:13.456Z" },
      },
      toolResult: result({
        tool: "run_command",
        status: "failure",
        stdout: "Started at 2026-08-03 10:12:13 and failed",
        stderr: "logged 2026/08/03 10:12:13",
        content: "trace timestamp 2026-08-03T10:12:13.456Z",
        exitCode: 1,
      }),
      sensorReport: {
        status: "failure",
        exitCode: 1,
        failedTests: [],
        errorSummary: "Failure at 2026-08-03T10:12:13.456Z",
        stdoutExcerpt: "Started at 2026-08-03 10:12:13 and failed",
        stderrExcerpt: "logged 2026/08/03 10:12:13",
      },
    });

    expect(first).toBe(second);
  });

  test("keeps stable invalid-action reasons while excluding transient reason details", () => {
    const first = buildFingerprint({
      action: { type: "invalid", reason: "Unknown tool at 2026-08-03T10:11:12.123Z in C:\\Users\\agent\\AppData\\Local\\Temp\\run-a\\request.json", raw: null },
    });
    const sameStableReason = buildFingerprint({
      action: { type: "invalid", reason: "Unknown tool at 2026-08-03T10:12:13.456Z in C:\\Users\\agent\\AppData\\Local\\Temp\\run-b\\request.json", raw: { traceId: "trace-b" } },
    });
    const differentReason = buildFingerprint({
      action: { type: "invalid", reason: "Missing required path", raw: null },
    });

    expect(first).toBe(sameStableReason);
    expect(first).not.toBe(differentReason);
  });

  test("preserves whitespace-significant action payloads for no-progress detection", () => {
    const tracker = new NoProgressTracker(2);
    const first = buildFingerprint({
      action: { type: "call_tool", tool: "write_file", args: { path: "config.yml", content: "items:\n  - first" } },
    });
    const differentlyIndented = buildFingerprint({
      action: { type: "call_tool", tool: "write_file", args: { path: "config.yml", content: "items:\n    - first" } },
    });

    expect(first).not.toBe(differentlyIndented);
    expect(tracker.record(first)).toBe(false);
    expect(tracker.record(differentlyIndented)).toBe(false);
    expect(tracker.record(differentlyIndented)).toBe(true);
  });

  test("stops after the configured count of repeated normalized fingerprints", () => {
    const tracker = new NoProgressTracker(2);

    expect(tracker.record("same failure")).toBe(false);
    expect(tracker.record("same failure")).toBe(true);
    expect(tracker.record("different failure")).toBe(false);
  });
});

function result(overrides: Partial<ToolResult> = {}): ToolResult {
  return {
    tool: "run_tests",
    status: "success",
    stdout: "",
    stderr: "",
    exitCode: 0,
    durationMs: 0,
    ...overrides,
  };
}
