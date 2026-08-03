import { truncateText } from "../tools/toolTypes.js";
import type { HarnessConfig, SensorReport, ToolResult } from "../types.js";

type OutputLimits = HarnessConfig["outputLimits"];

export function buildSensorReport(toolResult: ToolResult, outputLimits: OutputLimits): SensorReport {
  const stdoutExcerpt = truncateText(toolResult.stdout ?? "", outputLimits.stdoutChars);
  const stderrExcerpt = truncateText(toolResult.stderr ?? "", outputLimits.stderrChars);
  const failedTests = toolResult.tool === "run_tests" ? extractFailedTests(toolResult.stdout ?? "", toolResult.stderr ?? "") : [];
  const status = toolResult.status === "success" ? "pass" : toolResult.status;

  return {
    status,
    exitCode: toolResult.exitCode ?? null,
    failedTests,
    errorSummary: summarize(toolResult, failedTests),
    stdoutExcerpt,
    stderrExcerpt,
  };
}

function extractFailedTests(stdout: string, stderr: string): string[] {
  const matches = `${stdout}\n${stderr}`.matchAll(/^\s*(?:FAIL|\u25cf)\s+(.+?)(?:\r?$)/gim);
  const failedTests = new Set<string>();

  for (const match of matches) {
    const name = match[1]?.trim();
    if (name) {
      failedTests.add(name);
    }
  }

  return [...failedTests];
}

function summarize(toolResult: ToolResult, failedTests: string[]): string {
  if (toolResult.status === "success") {
    return toolResult.tool === "run_tests" ? "Tests passed." : "Command completed.";
  }
  if (toolResult.status === "timeout") {
    return "Process timed out.";
  }
  if (toolResult.tool === "run_tests" && failedTests.length > 0) {
    const noun = failedTests.length === 1 ? "test" : "tests";
    return `${failedTests.length} ${noun} failed: ${failedTests.join(", ")}.`;
  }
  if (toolResult.exitCode !== null) {
    return `Command failed with exit code ${toolResult.exitCode}.`;
  }
  return "Command failed.";
}
