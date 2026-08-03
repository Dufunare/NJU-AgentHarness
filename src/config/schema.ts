import { z } from "zod";

const positiveInteger = z.number().int().positive();

const toolNameSchema = z.enum(["read_file", "write_file", "run_command", "run_tests"]);

const scriptedMockLlmSchema = z
  .object({
    provider: z.literal("scripted_mock"),
    mockScriptPath: z.string().min(1),
  })
  .strict();

const openAiCompatibleLlmSchema = z
  .object({
    provider: z.literal("openai_compatible"),
    baseUrl: z.string().min(1),
    model: z.string().min(1),
    credentialRef: z.string().min(1),
    timeoutMs: positiveInteger,
  })
  .strict();

export const harnessConfigInputSchema = z
  .object({
    workspaceRoot: z.string().min(1),
    enabledTools: z.array(toolNameSchema),
    testCommand: z.string().min(1),
    commandTimeoutMs: positiveInteger,
    maxRounds: positiveInteger,
    wallClockBudgetMs: positiveInteger,
    feedbackRetryPolicy: z
      .object({
        noProgressThreshold: positiveInteger,
      })
      .strict(),
    outputLimits: z
      .object({
        stdoutChars: positiveInteger,
        stderrChars: positiveInteger,
        fileContentChars: positiveInteger,
      })
      .strict(),
    approvalPolicy: z
      .object({
        requireApprovalCommands: z.array(z.string()),
      })
      .strict(),
    llm: z.discriminatedUnion("provider", [scriptedMockLlmSchema, openAiCompatibleLlmSchema]),
    memory: z
      .object({
        path: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
    trace: z
      .object({
        path: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
