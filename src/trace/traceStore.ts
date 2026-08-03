import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { redactSecrets } from "./redact.js";
import type { TraceEntry, TraceStore as TraceStoreContract } from "../types.js";

export class JsonTraceStore implements TraceStoreContract {
  constructor(
    private readonly traceDirectory: string,
    private readonly secrets: readonly string[] = [],
  ) {}

  async append(runId: string, entry: TraceEntry): Promise<void> {
    const entries = await this.read(runId);
    entries.push(redactSecrets(entry, this.secrets) as TraceEntry);
    await mkdir(this.traceDirectory, { recursive: true });
    await writeFile(this.tracePath(runId), `${JSON.stringify(entries)}\n`, "utf8");
  }

  async read(runId: string): Promise<TraceEntry[]> {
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
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
