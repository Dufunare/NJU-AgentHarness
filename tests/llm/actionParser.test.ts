import { describe, expect, test } from "vitest";

import { parseAgentResponse } from "../../src/llm/actionParser.js";
import type { LlmOutput, ToolName } from "../../src/types.js";

const allTools: ToolName[] = ["read_file", "write_file", "run_command", "run_tests"];

function output(action: unknown): LlmOutput {
  return {
    message: "next step",
    action,
    raw: { provider: "test", action },
  };
}

describe("parseAgentResponse", () => {
  test("parses a done action into a nested agent decision", () => {
    const decision = parseAgentResponse(output({ type: "done", summary: "all set" }), allTools, 3);

    expect(decision).toEqual({
      round: 3,
      message: "next step",
      action: { type: "done", summary: "all set" },
      raw: { provider: "test", action: { type: "done", summary: "all set" } },
    });
  });

  test("parses a strict write_file tool call", () => {
    const decision = parseAgentResponse(
      output({
        type: "call_tool",
        tool: "write_file",
        args: { path: "src/example.ts", content: "export const value = 1;\n" },
      }),
      allTools,
      1,
    );

    expect(decision.action).toEqual({
      type: "call_tool",
      tool: "write_file",
      args: { path: "src/example.ts", content: "export const value = 1;\n" },
    });
  });

  test("returns invalid for unknown tools", () => {
    const decision = parseAgentResponse(output({ type: "call_tool", tool: "delete_file", args: { path: "src/example.ts" } }), allTools, 1);

    expect(decision.action).toMatchObject({
      type: "invalid",
      raw: { type: "call_tool", tool: "delete_file", args: { path: "src/example.ts" } },
    });
  });

  test("returns invalid for disabled tools", () => {
    const decision = parseAgentResponse(output({ type: "call_tool", tool: "run_command", args: { command: "npm test" } }), ["read_file"], 1);

    expect(decision.action).toMatchObject({
      type: "invalid",
      raw: { type: "call_tool", tool: "run_command", args: { command: "npm test" } },
    });
  });

  test("returns invalid instead of throwing for invalid JSON action strings", () => {
    const decision = parseAgentResponse(output("{ bad json"), allTools, 1);

    expect(decision.action).toMatchObject({
      type: "invalid",
      raw: "{ bad json",
    });
  });

  test("returns invalid for missing required fields", () => {
    const decision = parseAgentResponse(output({ type: "call_tool", tool: "read_file" }), allTools, 1);

    expect(decision.action).toMatchObject({
      type: "invalid",
      raw: { type: "call_tool", tool: "read_file" },
    });
  });

  test("returns invalid for invalid tool args", () => {
    const decision = parseAgentResponse(output({ type: "call_tool", tool: "read_file", args: { path: 42 } }), allTools, 1);

    expect(decision.action).toMatchObject({
      type: "invalid",
      raw: { type: "call_tool", tool: "read_file", args: { path: 42 } },
    });
  });

  test("returns invalid when run_tests includes any extra args", () => {
    const decision = parseAgentResponse(output({ type: "call_tool", tool: "run_tests", args: { command: "npm test" } }), allTools, 1);

    expect(decision.action).toMatchObject({
      type: "invalid",
      raw: { type: "call_tool", tool: "run_tests", args: { command: "npm test" } },
    });
  });
});
