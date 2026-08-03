import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";

import type { HarnessConfig, ToolResult } from "../types.js";
import type { CallToolAction } from "./toolTypes.js";
import { truncateText } from "./toolTypes.js";

export async function readFileTool(action: Extract<CallToolAction, { tool: "read_file" }>, config: HarnessConfig): Promise<ToolResult> {
  const started = Date.now();

  try {
    const filePath = resolveWorkspacePath(config.workspaceRoot, action.args.path);
    const content = await readFile(filePath, "utf8");

    return {
      tool: "read_file",
      status: "success",
      content: truncateText(content, config.outputLimits.fileContentChars),
      exitCode: null,
      durationMs: Date.now() - started,
    };
  } catch (error) {
    return {
      tool: "read_file",
      status: "failure",
      content: error instanceof Error ? error.message : "Failed to read file.",
      exitCode: null,
      durationMs: Date.now() - started,
    };
  }
}

export async function writeFileTool(action: Extract<CallToolAction, { tool: "write_file" }>, config: HarnessConfig): Promise<ToolResult> {
  const started = Date.now();

  try {
    const filePath = resolveWorkspacePath(config.workspaceRoot, action.args.path);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, action.args.content, "utf8");

    return {
      tool: "write_file",
      status: "success",
      content: truncateText(action.args.content, config.outputLimits.fileContentChars),
      exitCode: null,
      durationMs: Date.now() - started,
    };
  } catch (error) {
    return {
      tool: "write_file",
      status: "failure",
      content: error instanceof Error ? error.message : "Failed to write file.",
      exitCode: null,
      durationMs: Date.now() - started,
    };
  }
}

function resolveWorkspacePath(workspaceRoot: string, targetPath: string): string {
  const workspace = resolve(workspaceRoot);
  const resolved = resolve(workspace, targetPath);
  const pathFromWorkspace = relative(workspace, resolved);

  if (pathFromWorkspace === "" || (!pathFromWorkspace.startsWith("..") && !isAbsolute(pathFromWorkspace))) {
    return resolved;
  }

  throw new Error("File path must resolve inside workspaceRoot.");
}
