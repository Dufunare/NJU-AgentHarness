import type { HarnessConfig, ToolName, ToolRegistry, ToolResult } from "../types.js";
import { callToolActionSchema } from "../llm/actionSchemas.js";
import { runCommandTool, runTestsTool } from "./commandTools.js";
import { readFileTool, writeFileTool } from "./fileTools.js";
import type { CallToolAction, ToolHandler } from "./toolTypes.js";

const defaultHandlers: Map<ToolName, ToolHandler> = new Map<ToolName, ToolHandler>([
  ["read_file", readFileTool as ToolHandler],
  ["write_file", writeFileTool as ToolHandler],
  ["run_command", runCommandTool as ToolHandler],
  ["run_tests", runTestsTool as ToolHandler],
]);

export function createToolRegistry(handlers: Map<ToolName, ToolHandler> = defaultHandlers): ToolRegistry {
  return {
    async dispatch(action: CallToolAction, config: HarnessConfig): Promise<ToolResult> {
      if (!isCallToolAction(action)) {
        throw new Error("Tool registry dispatch requires a validated call_tool action.");
      }

      const enabledHandlers = new Map([...handlers].filter(([tool]) => config.enabledTools.includes(tool)));
      const handler = enabledHandlers.get(action.tool);
      if (!handler) {
        throw new Error(`Tool is not enabled or registered: ${action.tool}.`);
      }

      return handler(action as never, config);
    },
  };
}

function isCallToolAction(action: unknown): action is CallToolAction {
  return callToolActionSchema.safeParse(action).success;
}
