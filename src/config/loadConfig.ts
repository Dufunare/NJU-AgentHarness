import { readFile, realpath } from "node:fs/promises";
import path from "node:path";
import { ZodError } from "zod";

import type { HarnessConfig, HarnessConfigInput } from "../types.js";
import { harnessConfigInputSchema } from "./schema.js";

const sensitiveKeys = new Set(["apikey", "token", "secret", "password"]);

export async function loadConfig(configPath: string): Promise<HarnessConfig> {
  const absoluteConfigPath = path.resolve(configPath);
  const configDir = path.dirname(await canonicalizeExistingPath(absoluteConfigPath));
  const rawConfig = JSON.parse(await readFile(absoluteConfigPath, "utf8")) as unknown;

  rejectSensitiveKeys(rawConfig);

  const input = parseConfig(rawConfig);
  const workspaceRoot = await canonicalizeWorkspace(resolveFromConfigDir(configDir, input.workspaceRoot));
  const memoryPath = resolveRuntimePath({
    configDir,
    workspaceRoot,
    explicitPath: input.memory?.path,
    defaultPath: path.join(workspaceRoot, ".harness", "memory.json"),
    fieldName: "memory.path",
  });
  const tracePath = resolveRuntimePath({
    configDir,
    workspaceRoot,
    explicitPath: input.trace?.path,
    defaultPath: path.join(workspaceRoot, ".harness", "traces"),
    fieldName: "trace.path",
  });

  return {
    ...input,
    workspaceRoot,
    llm:
      input.llm.provider === "scripted_mock"
        ? {
            provider: "scripted_mock",
            mockScriptPath: resolveFromConfigDir(configDir, input.llm.mockScriptPath),
          }
        : input.llm,
    memory: { path: memoryPath },
    trace: { path: tracePath },
  };
}

function parseConfig(rawConfig: unknown): HarnessConfigInput {
  try {
    return harnessConfigInputSchema.parse(rawConfig) as HarnessConfigInput;
  } catch (error) {
    if (error instanceof ZodError) {
      throw new Error(`Invalid config: ${formatZodError(error)}`);
    }
    throw error;
  }
}

function formatZodError(error: ZodError): string {
  return error.issues
    .map((issue) => {
      const issuePath = issue.path.join(".") || "<root>";
      const keys =
        "keys" in issue && Array.isArray(issue.keys) && issue.keys.length > 0
          ? ` (${issue.keys.join(", ")})`
          : "";
      return `${issuePath}: ${issue.message}${keys}`;
    })
    .join("; ");
}

function rejectSensitiveKeys(value: unknown, segments: string[] = []): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => rejectSensitiveKeys(item, [...segments, String(index)]));
    return;
  }

  if (!isPlainObject(value)) {
    return;
  }

  for (const [key, child] of Object.entries(value)) {
    const nextSegments = [...segments, key];
    if (sensitiveKeys.has(normalizeSensitiveKey(key))) {
      throw new Error(`Config contains sensitive key at ${nextSegments.join(".")}`);
    }
    rejectSensitiveKeys(child, nextSegments);
  }
}

function normalizeSensitiveKey(key: string): string {
  return key.toLowerCase().replaceAll("_", "").replaceAll("-", "").replaceAll(".", "");
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function canonicalizeWorkspace(workspaceRoot: string): Promise<string> {
  try {
    return await canonicalizeExistingPath(workspaceRoot);
  } catch {
    return path.resolve(workspaceRoot);
  }
}

async function canonicalizeExistingPath(existingPath: string): Promise<string> {
  return realpath(existingPath);
}

function resolveRuntimePath(options: {
  configDir: string;
  workspaceRoot: string;
  explicitPath: string | undefined;
  defaultPath: string;
  fieldName: string;
}): string {
  const resolved = options.explicitPath
    ? resolveFromConfigDir(options.configDir, options.explicitPath)
    : path.resolve(options.defaultPath);
  if (!isInsidePath(options.workspaceRoot, resolved)) {
    throw new Error(`${options.fieldName} must resolve inside workspaceRoot`);
  }
  return resolved;
}

function resolveFromConfigDir(configDir: string, targetPath: string): string {
  return path.resolve(configDir, targetPath);
}

function isInsidePath(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}
