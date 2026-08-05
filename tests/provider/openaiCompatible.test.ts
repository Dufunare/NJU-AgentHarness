import { describe, expect, test, vi } from "vitest";

import { parseAgentResponse } from "../../src/llm/actionParser.js";
import { OpenAICompatibleProvider, OpenAICompatibleProviderError, type OpenAICompatibleRequest } from "../../src/llm/openaiCompatible.js";
import type { LlmInput } from "../../src/types.js";

const credential = "test-secret-token";
const input: LlmInput = {
  context: [{ role: "user", content: "Fix the test." }],
  toolMenu: ["read_file", "run_tests"],
};

function provider(
  transport: (request: OpenAICompatibleRequest) => Promise<{ status: number; body: unknown }>,
  timeoutMs = 50,
) {
  return new OpenAICompatibleProvider({
    baseUrl: "https://llm.example/v1/",
    model: "test-model",
    credentialRef: "OPENAI_API_KEY",
    timeoutMs,
    credentials: { OPENAI_API_KEY: credential },
    transport,
  });
}

function completion(content: unknown) {
  return { status: 200, body: { id: "chatcmpl-test", choices: [{ message: { content } }] } };
}

describe("OpenAICompatibleProvider", () => {
  test("converts one input into a non-streaming request and returns raw LlmOutput", async () => {
    let received: OpenAICompatibleRequest | undefined;
    const llm = provider(async (request) => {
      received = request;
      return completion(JSON.stringify({ message: "I will run the tests.", action: { type: "call_tool", tool: "run_tests", args: {} } }));
    });

    await expect(llm.next(input)).resolves.toEqual({
      message: "I will run the tests.",
      action: { type: "call_tool", tool: "run_tests", args: {} },
      raw: { id: "chatcmpl-test", choices: [{ message: { content: JSON.stringify({ message: "I will run the tests.", action: { type: "call_tool", tool: "run_tests", args: {} } }) } }] },
    });
    expect(received).toEqual({
      url: "https://llm.example/v1/chat/completions",
      method: "POST",
      signal: expect.any(AbortSignal),
      headers: { "content-type": "application/json", authorization: "Bearer test-secret-token" },
      body: {
        model: "test-model",
        stream: false,
        messages: [{ role: "user", content: "Fix the test." }],
      },
    });
  });

  test("normalizes non-success responses without leaking credentials", async () => {
    const llm = provider(async () => ({ status: 500, body: { error: { message: `upstream failed: ${credential}` } } }));

    await expect(llm.next(input)).rejects.toMatchObject({ name: "OpenAICompatibleProviderError", code: "http" });
    await expect(llm.next(input)).rejects.not.toThrow(credential);
  });

  test("normalizes transport failures without leaking credentials", async () => {
    const llm = provider(async () => Promise.reject(new OpenAICompatibleProviderError("transport", `socket closed: ${credential}`)));

    await expect(llm.next(input)).rejects.toMatchObject({ name: "OpenAICompatibleProviderError", code: "transport" });
    await expect(llm.next(input)).rejects.not.toThrow(credential);
  });

  test("uses a fixed timeout error when transport does not settle", async () => {
    vi.useFakeTimers();
    let receivedSignal: AbortSignal | undefined;
    const llm = provider(async (request) => {
      receivedSignal = request.signal;
      return new Promise(() => undefined);
    });

    try {
      const operation = llm.next(input).catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(50);

      const error = await operation;
      expect(error).toEqual(new OpenAICompatibleProviderError("timeout", "OpenAI-compatible request timed out."));
      expect(String(error)).not.toContain(credential);
      expect(receivedSignal?.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  test("rejects a completion without a message or action", async () => {
    const missingAction = provider(async () => completion(JSON.stringify({ message: "Missing action." })));
    const missingMessage = provider(async () => completion(JSON.stringify({ action: { type: "done", summary: "Missing message." } })));

    await expect(missingAction.next(input)).rejects.toEqual(new OpenAICompatibleProviderError("response", "OpenAI-compatible response is missing message or action."));
    await expect(missingMessage.next(input)).rejects.toEqual(new OpenAICompatibleProviderError("response", "OpenAI-compatible response is missing message or action."));
  });

  test("keeps invalid action JSON raw for parseAgentResponse", async () => {
    const llm = provider(async () => completion(JSON.stringify({ message: "Trying this.", action: "{ not json" })));

    const output = await llm.next(input);

    expect(output).toMatchObject({ message: "Trying this.", action: "{ not json" });
    expect(parseAgentResponse(output, input.toolMenu, 2).action).toMatchObject({ type: "invalid", raw: "{ not json" });
  });
});
