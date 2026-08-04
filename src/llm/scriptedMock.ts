import { z } from "zod";

import type { ContextMessage, FeedbackClassification, LLMProvider, LlmInput, LlmOutput, RunStopReason, ToolName } from "../types.js";

const toolNameSchema = z.enum(["read_file", "write_file", "run_command", "run_tests"]);

const feedbackClassificationSchema = z.enum([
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
]);

const runStopReasonSchema = z.enum([
  "completed",
  "waiting_for_approval",
  "rejected",
  "no_progress",
  "max_rounds",
  "wall_clock_budget_exceeded",
  "fatal_error",
]);

const scriptStepSchema = z
  .object({
    expect: z
      .object({
        feedbackClassification: feedbackClassificationSchema.optional(),
        contextContains: z.string().min(1).optional(),
        lastTool: toolNameSchema.optional(),
        lastStopReason: runStopReasonSchema.optional(),
      })
      .strict()
      .optional(),
    respond: z
      .object({
        message: z.string(),
        action: z.unknown(),
        raw: z.unknown(),
      })
      .strict(),
  })
  .strict();

const scriptedMockStateSchema = z
  .object({
    cursor: z.number().int().nonnegative(),
  })
  .strict();

export type ScriptedMockExpectation = {
  feedbackClassification?: FeedbackClassification | undefined;
  contextContains?: string | undefined;
  lastTool?: ToolName | undefined;
  lastStopReason?: RunStopReason | undefined;
};

export type ScriptedMockStep = {
  expect?: ScriptedMockExpectation;
  respond: LlmOutput;
};

export class ScriptedMockLLM implements LLMProvider {
  private readonly steps: ScriptedMockStep[];
  private cursor = 0;

  constructor(steps: ScriptedMockStep[]) {
    this.steps = z.array(scriptStepSchema).parse(steps).map((step) => {
      if (step.expect === undefined) {
        return { respond: step.respond };
      }

      return {
        expect: step.expect,
        respond: step.respond,
      };
    });
  }

  async next(input: LlmInput): Promise<LlmOutput> {
    const step = this.steps[this.cursor];
    if (step === undefined) {
      throw new Error("ScriptedMockLLM script exhausted.");
    }

    assertInputMatches(step.expect, input);
    this.cursor += 1;
    return step.respond;
  }

  snapshotState(): unknown {
    return { cursor: this.cursor };
  }

  restoreState(state: unknown): void {
    const restored = scriptedMockStateSchema.parse(state);
    if (restored.cursor > this.steps.length) {
      throw new Error("ScriptedMockLLM state cursor exceeds the configured script length.");
    }
    this.cursor = restored.cursor;
  }
}

function assertInputMatches(expectation: ScriptedMockExpectation | undefined, input: LlmInput): void {
  if (
    expectation?.feedbackClassification !== undefined &&
    !hasFeedbackClassification(input.context, expectation.feedbackClassification)
  ) {
    throw new Error(`ScriptedMockLLM expectation failed: feedbackClassification ${expectation.feedbackClassification}.`);
  }

  if (expectation?.contextContains !== undefined && !contextContains(input.context, expectation.contextContains)) {
    throw new Error(`ScriptedMockLLM expectation failed: contextContains ${JSON.stringify(expectation.contextContains)}.`);
  }

  if (expectation?.lastTool !== undefined && findLastTool(input.context) !== expectation.lastTool) {
    throw new Error(`ScriptedMockLLM expectation failed: lastTool ${expectation.lastTool}.`);
  }

  if (expectation?.lastStopReason !== undefined && findLastStopReason(input.context) !== expectation.lastStopReason) {
    throw new Error(`ScriptedMockLLM expectation failed: lastStopReason ${expectation.lastStopReason}.`);
  }
}

function contextContains(context: ContextMessage[], needle: string): boolean {
  return context.some((message) => message.content.includes(needle));
}

function hasFeedbackClassification(context: ContextMessage[], classification: FeedbackClassification): boolean {
  return context.some((message) => {
    if (message.role !== "feedback") {
      return false;
    }

    const parsed = parseJsonObject(message.content);
    if (parsed?.classification === classification) {
      return true;
    }

    return readKeyValue(message.content, "classification") === classification;
  });
}

function findLastTool(context: ContextMessage[]): ToolName | undefined {
  for (const message of [...context].reverse()) {
    if (message.role !== "tool") {
      continue;
    }

    const parsed = parseJsonObject(message.content);
    const tool = typeof parsed?.tool === "string" ? parsed.tool : readKeyValue(message.content, "tool");
    const result = toolNameSchema.safeParse(tool);
    if (result.success) {
      return result.data;
    }
  }

  return undefined;
}

function findLastStopReason(context: ContextMessage[]): RunStopReason | undefined {
  for (const message of [...context].reverse()) {
    const parsed = parseJsonObject(message.content);
    const stopReason = typeof parsed?.stopReason === "string" ? parsed.stopReason : readKeyValue(message.content, "stopReason");
    const result = runStopReasonSchema.safeParse(stopReason);
    if (result.success) {
      return result.data;
    }
  }

  return undefined;
}

function parseJsonObject(content: string): Record<string, unknown> | undefined {
  try {
    const parsed: unknown = JSON.parse(content);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return undefined;
  }

  return undefined;
}

function readKeyValue(content: string, key: string): string | undefined {
  const match = new RegExp(`(?:^|\\s)${key}=([^\\s]+)`).exec(content);
  return match?.[1];
}
