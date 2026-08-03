import { z } from "zod";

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

export const callToolActionSchema = z.union([readFileActionSchema, writeFileActionSchema, runCommandActionSchema, runTestsActionSchema]);

export const actionSchema = z.union([doneActionSchema, callToolActionSchema]);
