import { mkdir, open, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { redactSecrets } from "../trace/redact.js";
import { assertNoConfiguredSecrets } from "../trace/secretPolicy.js";
import type { PendingRunSnapshot, RunSnapshotStore } from "../types.js";

export class FileRunSnapshotStore implements RunSnapshotStore {
  constructor(
    private readonly workspaceRoot: string,
    private readonly secrets: readonly string[] = [],
  ) {}

  async save(snapshot: PendingRunSnapshot): Promise<void> {
    assertNoConfiguredSecrets(snapshot, this.secrets);
    await mkdir(this.runsDirectory(), { recursive: true });
    await writeFile(this.snapshotPath(snapshot.runId), `${JSON.stringify(redactSecrets(snapshot, this.secrets), null, 2)}\n`, "utf8");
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

  async acquireClaim(runId: string): Promise<void> {
    await mkdir(this.runsDirectory(), { recursive: true });
    try {
      const claim = await open(this.claimPath(runId), "wx");
      await claim.close();
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") {
        throw new Error(`Run snapshot already claimed: ${runId}`);
      }
      throw error;
    }
  }

  async consume(runId: string, approvalId: string): Promise<PendingRunSnapshot> {
    const snapshot = await this.load(runId);
    if (snapshot.approvalId !== approvalId) {
      throw new Error(`Run snapshot approval generation mismatch: ${runId}`);
    }
    await rm(this.snapshotPath(runId));
    return snapshot;
  }

  async releaseClaim(runId: string): Promise<void> {
    await rm(this.claimPath(runId), { force: true });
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

  private claimPath(runId: string): string {
    return path.join(this.runsDirectory(), `${safeRunId(runId)}.claim`);
  }
}

function safeRunId(runId: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(runId)) {
    throw new Error("Run ID must contain only letters, numbers, underscores, and hyphens.");
  }
  return runId;
}
