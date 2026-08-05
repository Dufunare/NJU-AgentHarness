import { existsSync } from "node:fs";
import path from "node:path";

import fastify, { type FastifyInstance } from "fastify";
import fastifyStatic from "@fastify/static";

import {
  runDemoScenario as defaultRunDemoScenario,
  startDemoSession as defaultStartDemoSession,
  type DemoScenarioName,
  type DemoScenarioResult,
  type DemoSession,
} from "../demos/scenarios.js";
import { ApprovalRequestError } from "../core/harnessCore.js";
import type { RunResult, TraceEntry } from "../types.js";

const scenarioNames = ["guardrail-block", "feedback-correction", "no-progress", "approval-flow"] as const satisfies readonly DemoScenarioName[];

type DemoRecord = {
  runResult: RunResult;
  traceEntries: TraceEntry[];
  session?: DemoSession;
};

export type WebServerOptions = {
  runDemoScenario?: (name: Exclude<DemoScenarioName, "approval-flow">) => Promise<DemoScenarioResult>;
  startDemoSession?: (name: DemoScenarioName) => Promise<DemoSession>;
  staticRoot?: string;
};

export function createServer(options: WebServerOptions = {}): FastifyInstance {
  const runDemoScenario = options.runDemoScenario ?? defaultRunDemoScenario;
  const startDemoSession = options.startDemoSession ?? defaultStartDemoSession;
  const records = new Map<string, DemoRecord>();
  const server = fastify();

  if (options.staticRoot !== undefined && existsSync(options.staticRoot)) {
    server.register(fastifyStatic, { root: options.staticRoot });
  }

  server.setErrorHandler((error, _request, reply) => {
    if (error instanceof ApprovalRequestError) {
      return reply.code(approvalErrorStatus(error.code)).send({ error: error.code });
    }
    if (typeof error === "object" && error !== null && "validation" in error) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    return reply.code(500).send({ error: "internal_error" });
  });

  server.get("/healthz", async () => ({ status: "ok" }));
  server.get("/api/scenarios", async () => ({ scenarios: scenarioNames }));

  server.post<{ Body: unknown }>("/api/run-demo", async (request, reply) => {
    if (!isRunDemoBody(request.body)) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const scenarioId = request.body.scenarioId;
    if (scenarioId === "approval-flow") {
      const session = await startDemoSession("approval-flow");
      try {
        const runResult = await session.start();
        const traceEntries = await session.readTrace(runResult.runId);
        records.set(runResult.runId, { runResult, traceEntries, session });
        return { runResult, traceEntries };
      } catch (error) {
        await session.dispose();
        throw error;
      }
    }

    const result = await runDemoScenario(scenarioId);
    records.set(result.runResult.runId, result);
    return result;
  });

  server.get<{ Params: { id: string } }>("/api/run/:id", async (request, reply) => {
    const record = records.get(request.params.id);
    if (record === undefined) {
      return reply.code(404).send({ error: "run_not_found" });
    }
    if (record.session !== undefined) {
      record.traceEntries = await record.session.readTrace(request.params.id);
    }
    return { runResult: record.runResult, traceEntries: record.traceEntries };
  });

  addApprovalRoute(server, "/api/run/:id/approve", "approve", records);
  addApprovalRoute(server, "/api/run/:id/reject", "reject", records);

  server.addHook("onClose", async () => {
    await Promise.all([...records.values()].flatMap((record) => record.session === undefined ? [] : [record.session.dispose()]));
  });

  return server;
}

function approvalErrorStatus(code: ApprovalRequestError["code"]): 409 | 503 {
  switch (code) {
    case "approval_store_unavailable":
    case "approval_snapshot_unavailable":
      return 503;
    case "approval_conflict":
    case "approval_stale":
    case "approval_not_pending":
    case "approval_runtime_mismatch":
    case "approval_provider_restore_failed":
      return 409;
  }
}

function isRunDemoBody(value: unknown): value is { scenarioId: DemoScenarioName } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const entries = Object.entries(value);
  return entries.length === 1 && entries[0]?.[0] === "scenarioId" && scenarioNames.includes(entries[0][1] as DemoScenarioName);
}

function addApprovalRoute(
  server: FastifyInstance,
  url: "/api/run/:id/approve" | "/api/run/:id/reject",
  operation: "approve" | "reject",
  records: Map<string, DemoRecord>,
): void {
  server.post<{ Params: { id: string }; Body: unknown }>(url, async (request, reply) => {
    if (!isApprovalBody(request.body)) {
      return reply.code(400).send({ error: "invalid_request" });
    }
    const record = records.get(request.params.id);
    if (record?.session === undefined) {
      return reply.code(404).send({ error: "pending_run_not_found" });
    }

    const runResult = operation === "approve"
      ? await record.session.approve(request.params.id, request.body.approvalId)
      : await record.session.reject(request.params.id, request.body.approvalId);
    const traceEntries = await record.session.readTrace(request.params.id);
    await record.session.dispose();
    records.set(request.params.id, { runResult, traceEntries });
    return { runResult, traceEntries };
  });
}

function isApprovalBody(value: unknown): value is { approvalId: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const entries = Object.entries(value);
  return entries.length === 1 && entries[0]?.[0] === "approvalId" && typeof entries[0][1] === "string" && entries[0][1].length > 0;
}
