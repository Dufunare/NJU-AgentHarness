import { z } from "zod";

// ---- Tool names ----

const toolNameSchema = z.enum([
  "read_file",
  "write_file",
  "run_command",
  "run_tests",
]);

// ---- Output limits ----

const outputLimitsSchema = z.object({
  stdoutChars: z.number().int().positive("stdoutChars must be a positive integer"),
  stderrChars: z.number().int().positive("stderrChars must be a positive integer"),
  fileContentChars: z.number().int().positive("fileContentChars must be a positive integer"),
});

// ---- Feedback retry policy ----

const feedbackRetryPolicySchema = z.object({
  noProgressThreshold: z.number().int().positive("noProgressThreshold must be a positive integer"),
});

// ---- Approval policy ----

const approvalPolicySchema = z.object({
  requireApprovalCommands: z.array(z.string()),
});

// ---- LLM provider ----

const scriptedMockLlmSchema = z
  .object({
    provider: z.literal("scripted_mock"),
    mockScriptPath: z.string(),
  })
  .strict();

const openaiCompatibleLlmSchema = z
  .object({
    provider: z.literal("openai_compatible"),
    baseUrl: z.string(),
    model: z.string(),
    credentialRef: z.string(),
    timeoutMs: z.number().int().positive(),
  })
  .strict();

const llmSchema = z.discriminatedUnion("provider", [
  scriptedMockLlmSchema,
  openaiCompatibleLlmSchema,
]);

// ---- Memory and trace ----

const memorySchema = z.object({
  path: z.string(),
});

const traceSchema = z.object({
  path: z.string(),
});

// ---- Full config schema ----

export const harnessConfigSchema = z
  .object({
    workspaceRoot: z.string(),
    enabledTools: z.array(toolNameSchema),
    testCommand: z.string(),
    commandTimeoutMs: z.number().int().positive(),
    maxRounds: z.number().int().positive(),
    wallClockBudgetMs: z.number().int().positive(),
    feedbackRetryPolicy: feedbackRetryPolicySchema,
    outputLimits: outputLimitsSchema,
    approvalPolicy: approvalPolicySchema,
    llm: llmSchema,
    memory: memorySchema,
    trace: traceSchema,
  })
  .strict();

export type ValidatedHarnessConfig = z.infer<typeof harnessConfigSchema>;