import type { Action, HarnessConfig, ToolName, ToolResult } from "../types.js";

export type CallToolAction = Extract<Action, { type: "call_tool" }>;

export type ToolHandler<TTool extends ToolName = ToolName> = (
  action: Extract<CallToolAction, { tool: TTool }>,
  config: HarnessConfig,
) => Promise<ToolResult>;

export const truncatedMarker = "[TRUNCATED]";

export function truncateText(value: string, maxChars: number): string {
  if (value.length <= maxChars) {
    return value;
  }

  if (maxChars <= truncatedMarker.length) {
    return truncatedMarker.slice(0, maxChars);
  }

  return `${value.slice(0, maxChars - truncatedMarker.length)}${truncatedMarker}`;
}
