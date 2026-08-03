import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { redactSecrets } from "./redact.js";
import type { TraceEntry, TraceStore as TraceStoreContract } from "../types.js";

export class JsonTraceStore implements TraceStoreContract {
  private readonly appendChains = new Map<string, Promise<void>>();

  constructor(
    private readonly traceDirectory: string,
    private readonly secrets: readonly string[] = [],
  ) {}

  async append(runId: string, entry: TraceEntry): Promise<void> {
    assertValidRunId(runId);
    const previous = this.appendChains.get(runId) ?? Promise.resolve();
    const append = previous.catch(() => undefined).then(() => this.appendEntry(runId, entry));
    this.appendChains.set(runId, append);

    try {
      await append;
    } finally {
      if (this.appendChains.get(runId) === append) {
        this.appendChains.delete(runId);
      }
    }
  }

  async read(runId: string): Promise<TraceEntry[]> {
    assertValidRunId(runId);
    try {
      return JSON.parse(await readFile(this.tracePath(runId), "utf8")) as TraceEntry[];
    } catch (error: unknown) {
      if (isMissingFileError(error)) {
        return [];
      }
      throw error;
    }
  }

  private tracePath(runId: string): string {
    return path.join(this.traceDirectory, `${runId}.json`);
  }

  private async appendEntry(runId: string, entry: TraceEntry): Promise<void> {
    const entries = await this.read(runId);
    entries.push(redactSecrets(entry, this.secrets) as TraceEntry);
    await mkdir(this.traceDirectory, { recursive: true });
    await writeFile(this.tracePath(runId), `${JSON.stringify(entries)}\n`, "utf8");
  }
}

function assertValidRunId(runId: string): void {
  if (runId.length === 0 || runId === "." || runId === ".." || path.basename(runId) !== runId) {
    throw new Error("runId must be a non-empty filename without path segments.");
  }
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
