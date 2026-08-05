import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { redactSecrets } from "../trace/redact.js";
import type { ContextMessage, MemoryCheckpoint, MemoryStore as MemoryStoreContract } from "../types.js";

type MemoryDocument = {
  project_notes: unknown[];
  checkpoints: MemoryCheckpoint[];
};

const emptyMemory = (): MemoryDocument => ({ project_notes: [], checkpoints: [] });

export class JsonMemoryStore implements MemoryStoreContract {
  private appendChain: Promise<void> = Promise.resolve();

  constructor(
    private readonly memoryPath: string,
    private readonly secrets: readonly string[] = [],
  ) {}

  async loadContext(): Promise<ContextMessage[]> {
    const memory = await this.readMemory();
    const context: ContextMessage[] = [];

    if (memory.project_notes.length > 0) {
      context.push({ role: "memory", content: JSON.stringify({ project_notes: memory.project_notes }) });
    }
    if (memory.checkpoints.length > 0) {
      context.push({ role: "memory", content: JSON.stringify({ checkpoints: memory.checkpoints }) });
    }

    return context;
  }

  async appendCheckpoint(checkpoint: MemoryCheckpoint): Promise<void> {
    const append = this.appendChain.then(async () => {
      const memory = await this.readMemory();
      memory.checkpoints.push(checkpoint);
      await this.writeMemory(memory);
    });
    this.appendChain = append.catch(() => undefined);
    return append;
  }

  private async readMemory(): Promise<MemoryDocument> {
    try {
      const raw = await readFile(this.memoryPath, "utf8");
      return parseMemory(raw);
    } catch (error: unknown) {
      if (isMissingFileError(error)) {
        const memory = emptyMemory();
        await this.writeMemory(memory);
        return memory;
      }
      throw error;
    }
  }

  private async writeMemory(memory: MemoryDocument): Promise<void> {
    await mkdir(path.dirname(this.memoryPath), { recursive: true });
    await writeFile(this.memoryPath, `${JSON.stringify(redactSecrets(memory, this.secrets))}\n`, "utf8");
  }
}

function parseMemory(raw: string): MemoryDocument {
  const parsed: unknown = JSON.parse(raw);
  if (!isMemoryDocument(parsed)) {
    throw new Error("Invalid memory JSON: expected project_notes and checkpoints arrays.");
  }
  return parsed;
}

function isMemoryDocument(value: unknown): value is MemoryDocument {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const record = value as Record<string, unknown>;
  return Array.isArray(record.project_notes) && Array.isArray(record.checkpoints);
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
