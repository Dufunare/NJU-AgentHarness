import { describe, expect, test } from "vitest";

import { parseAgentResponse } from "../../src/llm/actionParser.js";
import { ScriptedMockLLM } from "../../src/llm/scriptedMock.js";
import type { LlmInput } from "../../src/types.js";

const baseInput: LlmInput = {
  toolMenu: ["read_file", "write_file", "run_tests"],
  context: [{ role: "user", content: "Fix the failing test." }],
};

describe("ScriptedMockLLM", () => {
  test("restores its cursor in a new provider created from the same full script", async () => {
    const script = [
      {
        respond: {
          message: "First step.",
          action: { type: "call_tool", tool: "run_tests", args: {} },
          raw: { id: "step-1" },
        },
      },
      {
        respond: {
          message: "Second step.",
          action: { type: "done", summary: "finished" },
          raw: { id: "step-2" },
        },
      },
    ];
    const firstProcess = new ScriptedMockLLM(script);
    await firstProcess.next(baseInput);
    const state = firstProcess.snapshotState();
    const restartedProcess = new ScriptedMockLLM(script);

    restartedProcess.restoreState(state);

    await expect(restartedProcess.next(baseInput)).resolves.toMatchObject({ raw: { id: "step-2" } });
  });

  test("waits for feedbackClassification and contextContains before returning the next raw output", async () => {
    const llm = new ScriptedMockLLM([
      {
        respond: {
          message: "I will run tests.",
          action: { type: "call_tool", tool: "run_tests", args: {} },
          raw: { id: "step-1" },
        },
      },
      {
        expect: {
          feedbackClassification: "test_failure",
          contextContains: "TEST_FAILURE",
        },
        respond: {
          message: "I will correct the file.",
          action: {
            type: "call_tool",
            tool: "write_file",
            args: { path: "src/example.ts", content: "export const value = 1;\n" },
          },
          raw: { id: "step-2" },
        },
      },
    ]);

    await expect(llm.next(baseInput)).resolves.toEqual({
      message: "I will run tests.",
      action: { type: "call_tool", tool: "run_tests", args: {} },
      raw: { id: "step-1" },
    });

    await expect(llm.next(baseInput)).rejects.toThrow(/feedbackClassification/);

    const second = await llm.next({
      ...baseInput,
      context: [
        ...baseInput.context,
        {
          role: "feedback",
          content: "classification=test_failure\nTEST_FAILURE: expected 1 but received 0",
        },
      ],
    });

    expect(second).toEqual({
      message: "I will correct the file.",
      action: {
        type: "call_tool",
        tool: "write_file",
        args: { path: "src/example.ts", content: "export const value = 1;\n" },
      },
      raw: { id: "step-2" },
    });
  });

  test("asserts lastTool and lastStopReason against the current context", async () => {
    const llm = new ScriptedMockLLM([
      {
        expect: {
          lastTool: "run_tests",
          lastStopReason: "max_rounds",
        },
        respond: {
          message: "I saw the stopped run.",
          action: { type: "done", summary: "reported" },
          raw: { id: "step-1" },
        },
      },
    ]);

    await expect(
      llm.next({
        ...baseInput,
        context: [
          ...baseInput.context,
          { role: "tool", content: JSON.stringify({ tool: "read_file", status: "success" }) },
          { role: "tool", content: JSON.stringify({ tool: "run_tests", status: "failure" }) },
          { role: "assistant", content: "stopReason=max_rounds" },
        ],
      }),
    ).resolves.toMatchObject({ message: "I saw the stopped run." });
  });

  test("does not satisfy feedbackClassification from incidental prose", async () => {
    const llm = new ScriptedMockLLM([
      {
        expect: {
          feedbackClassification: "test_failure",
        },
        respond: {
          message: "I will react to a real failure.",
          action: { type: "call_tool", tool: "read_file", args: { path: "src/example.ts" } },
          raw: { id: "step-1" },
        },
      },
    ]);

    await expect(
      llm.next({
        ...baseInput,
        context: [
          ...baseInput.context,
          {
            role: "feedback",
            content: JSON.stringify({
              classification: "pass",
              note: "This prose mentions test_failure, but it is not the classification.",
            }),
          },
        ],
      }),
    ).rejects.toThrow(/feedbackClassification/);
  });

  test("returns raw LlmOutput and relies on parseAgentResponse for AgentDecision", async () => {
    const llm = new ScriptedMockLLM([
      {
        respond: {
          message: "I will read the file.",
          action: { type: "call_tool", tool: "read_file", args: { path: "src/types.ts" } },
          raw: { id: "raw-provider-payload" },
        },
      },
    ]);

    const providerOutput = await llm.next(baseInput);

    expect(providerOutput).toEqual({
      message: "I will read the file.",
      action: { type: "call_tool", tool: "read_file", args: { path: "src/types.ts" } },
      raw: { id: "raw-provider-payload" },
    });
    expect(providerOutput).not.toHaveProperty("round");

    const decision = parseAgentResponse(providerOutput, baseInput.toolMenu, 7);

    expect(decision).toEqual({
      round: 7,
      message: "I will read the file.",
      action: { type: "call_tool", tool: "read_file", args: { path: "src/types.ts" } },
      raw: { id: "raw-provider-payload" },
    });
  });
});
