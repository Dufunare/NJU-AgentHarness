import { describe, expect, test, vi } from "vitest";

import { ApprovalRequestError } from "../../src/core/harnessCore.js";
import { createServer } from "../../src/web/server.js";
import type { DemoScenarioName, DemoScenarioResult, DemoSession } from "../../src/demos/scenarios.js";
import type { RunResult, TraceEntry } from "../../src/types.js";

const scenarioNames: readonly DemoScenarioName[] = ["guardrail-block", "feedback-correction", "no-progress", "approval-flow"];
const runResult: RunResult = {
  runId: "run-123",
  status: "completed",
  stopReason: "completed",
  rounds: 1,
  traceId: "trace-123",
  finalMessage: "Done.",
  summary: "Demo complete.",
};
const traceEntries: TraceEntry[] = [{ round: 1, timestamp: "2026-08-04T00:00:00.000Z", stopReason: "completed" }];

describe("Fastify web API", () => {
  test("health check does not initialize demo, credentials, or providers", async () => {
    const runDemoScenario = vi.fn();
    const startDemoSession = vi.fn();
    const server = createServer({ runDemoScenario, startDemoSession });

    const response = await server.inject({ method: "GET", url: "/healthz" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
    expect(runDemoScenario).not.toHaveBeenCalled();
    expect(startDemoSession).not.toHaveBeenCalled();
    await server.close();
  });

  test("lists only predefined scenario ids", async () => {
    const server = createServer({ runDemoScenario: vi.fn(), startDemoSession: vi.fn() });

    const response = await server.inject({ method: "GET", url: "/api/scenarios" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ scenarios: scenarioNames });
    await server.close();
  });

  test("runs a predefined non-approval demo through the shared demo service", async () => {
    const demo: DemoScenarioResult = { runResult, traceEntries };
    const runDemoScenario = vi.fn(async () => demo);
    const server = createServer({ runDemoScenario, startDemoSession: vi.fn() });

    const response = await server.inject({ method: "POST", url: "/api/run-demo", payload: { scenarioId: "guardrail-block" } });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(demo);
    expect(runDemoScenario).toHaveBeenCalledWith("guardrail-block");
    await server.close();
  });

  test("looks up the trace for a demo run", async () => {
    const session = demoSession();
    const server = createServer({ runDemoScenario: vi.fn(), startDemoSession: vi.fn(async () => session) });
    await server.inject({ method: "POST", url: "/api/run-demo", payload: { scenarioId: "approval-flow" } });

    const response = await server.inject({ method: "GET", url: `/api/run/${runResult.runId}` });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ runResult, traceEntries });
    expect(session.readTrace).toHaveBeenCalledWith(runResult.runId);
    await server.close();
  });

  test("forwards approvalId when approving a pending demo run", async () => {
    const session = demoSession();
    const server = createServer({ runDemoScenario: vi.fn(), startDemoSession: vi.fn(async () => session) });
    await server.inject({ method: "POST", url: "/api/run-demo", payload: { scenarioId: "approval-flow" } });

    const response = await server.inject({ method: "POST", url: `/api/run/${runResult.runId}/approve`, payload: { approvalId: "approval-123" } });

    expect(response.statusCode).toBe(200);
    expect(session.approve).toHaveBeenCalledWith(runResult.runId, "approval-123");
    await server.close();
  });

  test("forwards approvalId when rejecting a pending demo run", async () => {
    const session = demoSession();
    const server = createServer({ runDemoScenario: vi.fn(), startDemoSession: vi.fn(async () => session) });
    await server.inject({ method: "POST", url: "/api/run-demo", payload: { scenarioId: "approval-flow" } });

    const response = await server.inject({ method: "POST", url: `/api/run/${runResult.runId}/reject`, payload: { approvalId: "approval-123" } });

    expect(response.statusCode).toBe(200);
    expect(session.reject).toHaveBeenCalledWith(runResult.runId, "approval-123");
    await server.close();
  });

  test("returns a structured conflict when approval uses a stale approvalId", async () => {
    const session = demoSession({ approve: vi.fn(async () => { throw new ApprovalRequestError("approval_stale", "Approval generation mismatch."); }) });
    const server = createServer({ runDemoScenario: vi.fn(), startDemoSession: vi.fn(async () => session) });
    await server.inject({ method: "POST", url: "/api/run-demo", payload: { scenarioId: "approval-flow" } });

    const response = await server.inject({ method: "POST", url: `/api/run/${runResult.runId}/approve`, payload: { approvalId: "stale-approval" } });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: "approval_stale" });
    await server.close();
  });

  test("returns a structured conflict when rejection uses a stale approvalId", async () => {
    const session = demoSession({ reject: vi.fn(async () => { throw new ApprovalRequestError("approval_stale", "Approval generation mismatch."); }) });
    const server = createServer({ runDemoScenario: vi.fn(), startDemoSession: vi.fn(async () => session) });
    await server.inject({ method: "POST", url: "/api/run-demo", payload: { scenarioId: "approval-flow" } });

    const response = await server.inject({ method: "POST", url: `/api/run/${runResult.runId}/reject`, payload: { approvalId: "stale-approval" } });

    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: "approval_stale" });
    await server.close();
  });
});

function demoSession(overrides: Partial<DemoSession> = {}): DemoSession {
  return {
    start: vi.fn(async () => runResult),
    readTrace: vi.fn(async () => traceEntries),
    approve: vi.fn(async () => runResult),
    reject: vi.fn(async () => runResult),
    dispose: vi.fn(async () => undefined),
    ...overrides,
  };
}
