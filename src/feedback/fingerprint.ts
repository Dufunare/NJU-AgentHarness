import type { Action, FeedbackInput, SensorReport, ToolResult } from "../types.js";

export type FingerprintInput = Pick<FeedbackInput, "action" | "toolResult" | "sensorReport"> & {
  runId?: string;
  timestamp?: string;
  traceId?: string;
};

export function buildFingerprint(input: FingerprintInput): string {
  return JSON.stringify({
    action: normalizeAction(input.action),
    toolResult: input.toolResult === undefined ? undefined : normalizeToolResult(input.toolResult),
    sensorReport: input.sensorReport === undefined ? undefined : normalizeSensorReport(input.sensorReport),
  });
}

function normalizeAction(action: Action): unknown {
  if (action.type !== "call_tool") {
    return { type: action.type };
  }
  return { type: action.type, tool: action.tool, args: normalizeValue(action.args) };
}

function normalizeToolResult(toolResult: ToolResult): unknown {
  return {
    tool: toolResult.tool,
    status: toolResult.status,
    content: normalizeText(toolResult.content ?? ""),
    stdout: normalizeText(toolResult.stdout ?? ""),
    stderr: normalizeText(toolResult.stderr ?? ""),
    exitCode: toolResult.exitCode,
  };
}

function normalizeSensorReport(sensorReport: SensorReport): unknown {
  return {
    status: sensorReport.status,
    exitCode: sensorReport.exitCode,
    failedTests: sensorReport.failedTests.map(normalizeText),
    errorSummary: normalizeText(sensorReport.errorSummary),
    stdoutExcerpt: normalizeText(sensorReport.stdoutExcerpt),
    stderrExcerpt: normalizeText(sensorReport.stderrExcerpt),
  };
}

function normalizeValue(value: unknown): unknown {
  if (typeof value === "string") {
    return normalizeText(value);
  }
  if (Array.isArray(value)) {
    return value.map(normalizeValue);
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)).map(([key, entry]) => [key, normalizeValue(entry)]));
  }
  return value;
}

function normalizeText(value: string): string {
  return value
    .replace(/[A-Za-z]:\\Users\\[^\\\s]+\\AppData\\Local\\Temp\\[^\\\s]+/gi, "<TEMP>")
    .replace(/[A-Za-z]:\\Temp\\[^\\\s]+/gi, "<TEMP>")
    .replace(/\/tmp\/[^/\s]+/g, "<TEMP>")
    .replace(/\s+/g, " ")
    .trim();
}
