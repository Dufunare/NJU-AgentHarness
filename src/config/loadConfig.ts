import path from "node:path";
import fs from "node:fs/promises";
import { harnessConfigSchema } from "./schema.js";
import type { HarnessConfig } from "../types.js";

/**
 * Load and validate a harness.config.json file.
 *
 * - Validates the config against the Zod schema.
 * - Normalizes relative paths (workspaceRoot, mockScriptPath, memory.path,
 *   trace.path) against the config file's directory.
 * - Rejects raw secrets (unknown fields via strict schema).
 * - Rejects memory.path and trace.path outside the canonical workspace.
 */
export async function loadConfig(configPath: string): Promise<HarnessConfig> {
  // Read and parse
  let raw: unknown;
  try {
    const text = await fs.readFile(configPath, "utf-8");
    raw = JSON.parse(text);
  } catch (err) {
    if (err instanceof SyntaxError) {
      throw new Error(`Invalid JSON in config file: ${(err as Error).message}`);
    }
    throw new Error(
      `Failed to read config file: ${(err as Error).message}`,
    );
  }

  // Validate
  const parsed = harnessConfigSchema.parse(raw);

  // Normalize paths relative to config directory
  const configDir = path.dirname(path.resolve(configPath));
  const resolveRelative = (p: string): string =>
    path.isAbsolute(p) ? p : path.resolve(configDir, p);

  const workspaceRoot = resolveRelative(parsed.workspaceRoot);

  // Resolve llm paths
  let llm: HarnessConfig["llm"];
  if (parsed.llm.provider === "scripted_mock") {
    llm = {
      provider: "scripted_mock",
      mockScriptPath: resolveRelative(parsed.llm.mockScriptPath),
    };
  } else {
    llm = parsed.llm; // openai_compatible has no file paths to resolve
  }

  const memoryPath = resolveRelative(parsed.memory.path);
  const tracePath = resolveRelative(parsed.trace.path);

  // Validate memory and trace paths are inside workspace
  const workspaceRootResolved = path.resolve(workspaceRoot);

  function isInsideWorkspace(targetPath: string): boolean {
    const resolved = path.resolve(targetPath);
    return (
      resolved === workspaceRootResolved ||
      resolved.startsWith(workspaceRootResolved + path.sep)
    );
  }

  if (!isInsideWorkspace(memoryPath)) {
    throw new Error(
      `memory.path "${memoryPath}" is outside workspace "${workspaceRootResolved}"`,
    );
  }

  if (!isInsideWorkspace(tracePath)) {
    throw new Error(
      `trace.path "${tracePath}" is outside workspace "${workspaceRootResolved}"`,
    );
  }

  return {
    workspaceRoot,
    enabledTools: parsed.enabledTools,
    testCommand: parsed.testCommand,
    commandTimeoutMs: parsed.commandTimeoutMs,
    maxRounds: parsed.maxRounds,
    wallClockBudgetMs: parsed.wallClockBudgetMs,
    feedbackRetryPolicy: parsed.feedbackRetryPolicy,
    outputLimits: parsed.outputLimits,
    approvalPolicy: parsed.approvalPolicy,
    llm,
    memory: { path: memoryPath },
    trace: { path: tracePath },
  };
}