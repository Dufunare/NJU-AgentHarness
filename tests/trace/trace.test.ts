import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { redactSecrets } from "../../src/trace/redact.js";
import { JsonTraceStore } from "../../src/trace/traceStore.js";
import type { TraceEntry } from "../../src/types.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-trace-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("JsonTraceStore", () => {
  test("persists each appended trace entry before the run ends", async () => {
    const dir = await makeTempDir();
    const store = new JsonTraceStore(path.join(dir, ".harness", "traces"));
    const first: TraceEntry = { round: 1, timestamp: "2026-08-03T00:00:00.000Z" };
    const second: TraceEntry = { round: 2, timestamp: "2026-08-03T00:01:00.000Z" };

    await store.append("run-1", first);

    await expect(readFile(path.join(dir, ".harness", "traces", "run-1.json"), "utf8")).resolves.toBe(
      '[{"round":1,"timestamp":"2026-08-03T00:00:00.000Z"}]\n',
    );

    await store.append("run-1", second);

    await expect(store.read("run-1")).resolves.toEqual([first, second]);
  });

  test("preserves all concurrently appended entries for a run", async () => {
    const dir = await makeTempDir();
    const store = new JsonTraceStore(path.join(dir, ".harness", "traces"));
    const first: TraceEntry = { round: 1, timestamp: "2026-08-03T00:00:00.000Z" };
    const second: TraceEntry = { round: 2, timestamp: "2026-08-03T00:01:00.000Z" };

    await Promise.all([store.append("run-concurrent", first), store.append("run-concurrent", second)]);

    await expect(store.read("run-concurrent")).resolves.toEqual([first, second]);
  });

  test("rejects run IDs that traverse outside the configured trace directory", async () => {
    const dir = await makeTempDir();
    const store = new JsonTraceStore(path.join(dir, ".harness", "traces"));
    const entry: TraceEntry = { round: 1, timestamp: "2026-08-03T00:00:00.000Z" };

    await expect(store.append("../outside", entry)).rejects.toThrow(/runId/);
  });

  test("persists a fatal trace entry for a failed run", async () => {
    const dir = await makeTempDir();
    const store = new JsonTraceStore(path.join(dir, "traces"));
    const fatalEntry: TraceEntry = {
      round: 4,
      feedbackResult: {
        classification: "fatal_error",
        severity: "error",
        summary: "Trace persistence failed.",
        retryRecommendation: "stop",
        contextMessage: "FATAL_ERROR",
        fingerprint: "fatal",
      },
      stopReason: "fatal_error",
      timestamp: "2026-08-03T00:04:00.000Z",
    };

    await store.append("run-fatal", fatalEntry);

    await expect(store.read("run-fatal")).resolves.toEqual([fatalEntry]);
  });
});

describe("redactSecrets", () => {
  test("redacts decision raw data, secret-ish fields, and configured secret values", () => {
    expect(
      redactSecrets(
        {
          decision: { round: 1, message: "next", action: { type: "done", summary: "done" }, raw: { providerToken: "raw-value" } },
          api_key: "field-secret",
          nested: { password: "also-secret" },
          detail: "Bearer configured-value was supplied",
        },
        ["configured-value"],
      ),
    ).toEqual({
      decision: { round: 1, message: "next", action: { type: "done", summary: "done" }, raw: "[REDACTED]" },
      api_key: "[REDACTED]",
      nested: { password: "[REDACTED]" },
      detail: "Bearer [REDACTED] was supplied",
    });
  });
});
