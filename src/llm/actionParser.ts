import { z } from "zod";

import type { Action, AgentDecision, LlmOutput, ToolName } from "../types.js";

const doneActionSchema = z
  .object({
    type: z.literal("done"),
    summary: z.string().min(1),
  })
  .strict();

const readFileActionSchema = z
  .object({
    type: z.literal("call_tool"),
    tool: z.literal("read_file"),
    args: z
      .object({
        path: z.string().min(1),
      })
      .strict(),
  })
  .strict();

const writeFileActionSchema = z
  .object({
    type: z.literal("call_tool"),
    tool: z.literal("write_file"),
    args: z
      .object({
        path: z.string().min(1),
        content: z.string(),
      })
      .strict(),
  })
  .strict();

const runCommandActionSchema = z
  .object({
    type: z.literal("call_tool"),
    tool: z.literal("run_command"),
    args: z
      .object({
        command: z.string().min(1),
      })
      .strict(),
  })
  .strict();

const runTestsActionSchema = z
  .object({
    type: z.literal("call_tool"),
    tool: z.literal("run_tests"),
    args: z.object({}).strict(),
  })
  .strict();

const actionSchema = z.union([
  doneActionSchema,
  readFileActionSchema,
  writeFileActionSchema,
  runCommandActionSchema,
  runTestsActionSchema,
]);

export function parseAgentResponse(output: LlmOutput, enabledTools: ToolName[], round: number): AgentDecision {
  const message = typeof output.message === "string" ? output.message : "";
  const action = parseAction(output.action, enabledTools);

  return {
    round,
    message,
    action,
    raw: output.raw,
  };
}

function parseAction(rawAction: unknown, enabledTools: ToolName[]): Action {
  const action = parseActionJson(rawAction);
  if (!action.ok) {
    return invalidAction(action.reason, rawAction);
  }

  const parsed = actionSchema.safeParse(action.value);
  if (!parsed.success) {
    return invalidAction("Action does not match the required schema.", rawAction);
  }

  if (parsed.data.type === "call_tool" && !enabledTools.includes(parsed.data.tool)) {
    return invalidAction(`Tool is not enabled: ${parsed.data.tool}.`, rawAction);
  }

  return parsed.data;
}

function parseActionJson(rawAction: unknown): { ok: true; value: unknown } | { ok: false; reason: string } {
  if (typeof rawAction !== "string") {
    return { ok: true, value: rawAction };
  }

  try {
    return { ok: true, value: JSON.parse(rawAction) };
  } catch {
    return { ok: false, reason: "Action string is not valid JSON." };
  }
}

function invalidAction(reason: string, raw: unknown): Action {
  return {
    type: "invalid",
    reason,
    raw,
  };
}
