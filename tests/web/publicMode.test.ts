import { describe, expect, test, vi } from "vitest";

import { createServer } from "../../src/web/server.js";

describe("public-demo mode", () => {
  test.each([
    [{ scenarioId: "user-script" }],
    [{ scenarioId: "guardrail-block", command: "git status" }],
    [{ scenarioId: "guardrail-block", projectPath: "C:/user/project" }],
    [{ scenarioId: "guardrail-block", mockScriptPath: "C:/user/mock.json" }],
    [{ scenarioId: "guardrail-block", upload: "repository archive" }],
    [{ scenarioId: "guardrail-block", provider: { provider: "openai_compatible", apiKey: "secret" } }],
  ])("rejects untrusted run input %#", async (payload) => {
    const runDemoScenario = vi.fn();
    const startDemoSession = vi.fn();
    const server = createServer({ runDemoScenario, startDemoSession });

    const response = await server.inject({ method: "POST", url: "/api/run-demo", payload });

    expect(response.statusCode).toBe(400);
    expect(runDemoScenario).not.toHaveBeenCalled();
    expect(startDemoSession).not.toHaveBeenCalled();
    await server.close();
  });
});
