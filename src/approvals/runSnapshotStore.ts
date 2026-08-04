import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import type { PendingRunSnapshot, RunSnapshotStore } from "../types.js";

export class FileRunSnapshotStore implements RunSnapshotStore {
  constructor(private readonly workspaceRoot: string) {}

  async save(snapshot: PendingRunSnapshot): Promise<void> {
    await mkdir(this.runsDirectory(), { recursive: true });
    await writeFile(this.snapshotPath(snapshot.runId), `${JSON.stringify(snapshot, null, 2)}\n`, "utf8");
  }

  async load(runId: string): Promise<PendingRunSnapshot> {
    try {
      return JSON.parse(await readFile(this.snapshotPath(runId), "utf8")) as PendingRunSnapshot;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new Error(`Run snapshot not found: ${runId}`);
      }
      throw error;
    }
  }

  async delete(runId: string): Promise<void> {
    await rm(this.snapshotPath(runId), { force: true });
  }

  private runsDirectory(): string {
    return path.join(this.workspaceRoot, ".harness", "runs");
  }

  private snapshotPath(runId: string): string {
    return path.join(this.runsDirectory(), `${safeRunId(runId)}.json`);
  }
}

function safeRunId(runId: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(runId)) {
    throw new Error("Run ID must contain only letters, numbers, underscores, and hyphens.");
  }
  return runId;
}
