import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { JsonMemoryStore } from "../../src/memory/memoryStore.js";
import type { MemoryCheckpoint } from "../../src/types.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-memory-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe("JsonMemoryStore", () => {
  test("initializes missing memory as an empty JSON document", async () => {
    const dir = await makeTempDir();
    const memoryPath = path.join(dir, ".harness", "memory.json");
    const store = new JsonMemoryStore(memoryPath);

    await expect(store.loadContext()).resolves.toEqual([]);
    await expect(readFile(memoryPath, "utf8")).resolves.toBe('{"project_notes":[],"checkpoints":[]}\n');
  });

  test("throws from loadContext when persisted memory is invalid JSON", async () => {
    const dir = await makeTempDir();
    const memoryPath = path.join(dir, "memory.json");
    await writeFile(memoryPath, "{ invalid", "utf8");
    const store = new JsonMemoryStore(memoryPath);

    await expect(store.loadContext()).rejects.toThrow();
  });

  test("returns project notes before checkpoints in memory context", async () => {
    const dir = await makeTempDir();
    const memoryPath = path.join(dir, "memory.json");
    await writeFile(
      memoryPath,
      JSON.stringify({
        project_notes: [{ source: "human", timestamp: "2026-08-03T00:00:00.000Z", content: "Use NodeNext imports." }],
        checkpoints: [{ runId: "run-1", traceId: "trace-1", stopReason: "completed", summary: "Completed setup." }],
      }),
      "utf8",
    );
    const store = new JsonMemoryStore(memoryPath);

    await expect(store.loadContext()).resolves.toEqual([
      {
        role: "memory",
        content: '{"project_notes":[{"source":"human","timestamp":"2026-08-03T00:00:00.000Z","content":"Use NodeNext imports."}]}',
      },
      {
        role: "memory",
        content: '{"checkpoints":[{"runId":"run-1","traceId":"trace-1","stopReason":"completed","summary":"Completed setup."}]}',
      },
    ]);
  });

  test("appends a checkpoint to persisted memory", async () => {
    const dir = await makeTempDir();
    const memoryPath = path.join(dir, "memory.json");
    const checkpoint: MemoryCheckpoint = {
      runId: "run-2",
      traceId: "trace-2",
      stopReason: "fatal_error",
      summary: "Storage failed.",
    };
    const store = new JsonMemoryStore(memoryPath);

    await store.appendCheckpoint(checkpoint);

    await expect(readFile(memoryPath, "utf8")).resolves.toBe(
      '{"project_notes":[],"checkpoints":[{"runId":"run-2","traceId":"trace-2","stopReason":"fatal_error","summary":"Storage failed."}]}\n',
    );
  });

  test("preserves every checkpoint when appends are concurrent", async () => {
    const dir = await makeTempDir();
    const memoryPath = path.join(dir, "memory.json");
    const store = new JsonMemoryStore(memoryPath);
    const checkpoints: MemoryCheckpoint[] = [
      { runId: "run-1", traceId: "trace-1", stopReason: "completed", summary: "First checkpoint." },
      { runId: "run-2", traceId: "trace-2", stopReason: "max_rounds", summary: "Second checkpoint." },
      { runId: "run-3", traceId: "trace-3", stopReason: "fatal_error", summary: "Third checkpoint." },
    ];

    await Promise.all(checkpoints.map((checkpoint) => store.appendCheckpoint(checkpoint)));

    const persisted = JSON.parse(await readFile(memoryPath, "utf8")) as { checkpoints: MemoryCheckpoint[] };
    expect(persisted.checkpoints).toEqual(checkpoints);
  });
});
