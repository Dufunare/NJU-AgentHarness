import { execFile, spawn } from "node:child_process";

import type { HarnessConfig, ToolResult } from "../types.js";
import type { CallToolAction } from "./toolTypes.js";
import { truncateText } from "./toolTypes.js";

const maxProcessBufferBytes = 10 * 1024 * 1024;

export async function runCommandTool(action: Extract<CallToolAction, { tool: "run_command" }>, config: HarnessConfig): Promise<ToolResult> {
  return executeProcess("run_command", action.args.command, config);
}

export async function runTestsTool(_action: Extract<CallToolAction, { tool: "run_tests" }>, config: HarnessConfig): Promise<ToolResult> {
  return executeProcess("run_tests", config.testCommand, config);
}

async function executeProcess(tool: "run_command" | "run_tests", command: string, config: HarnessConfig): Promise<ToolResult> {
  const started = Date.now();

  return new Promise((resolve) => {
    let timedOut = false;
    let exceededBuffer = false;
    let stdout = "";
    let stderr = "";
    const child = spawn(command, {
      cwd: config.workspaceRoot,
      detached: process.platform !== "win32",
      shell: true,
      windowsHide: true,
    });

    child.stdout?.setEncoding("utf8");
    child.stderr?.setEncoding("utf8");
    child.stdout?.on("data", (chunk: string) => {
      stdout += chunk;
      if (Buffer.byteLength(stdout) > maxProcessBufferBytes) {
        exceededBuffer = true;
        clearTimeout(timeout);
        terminateProcess(child.pid);
      }
    });
    child.stderr?.on("data", (chunk: string) => {
      stderr += chunk;
      if (Buffer.byteLength(stderr) > maxProcessBufferBytes) {
        exceededBuffer = true;
        clearTimeout(timeout);
        terminateProcess(child.pid);
      }
    });

    const timeout = setTimeout(() => {
      timedOut = true;
      terminateProcess(child.pid);
    }, config.commandTimeoutMs);

    child.on("error", (error) => {
      clearTimeout(timeout);
      resolve(
        buildProcessResult({
          config,
          durationMs: Date.now() - started,
          exitCode: null,
          stderr: stderr || error.message,
          stdout,
          status: "failure",
          tool,
        }),
      );
    });

    child.on("close", (code, signal) => {
      clearTimeout(timeout);
      const durationMs = Date.now() - started;

      if (timedOut) {
        resolve(
          buildProcessResult({
            config,
            content: `Command timed out after ${config.commandTimeoutMs}ms.`,
            durationMs,
            exitCode: null,
            stderr,
            stdout,
            status: "timeout",
            tool,
          }),
        );
        return;
      }

      if (exceededBuffer || signal !== null) {
        resolve(buildProcessResult({ config, durationMs, exitCode: null, stderr, stdout, status: "failure", tool }));
        return;
      }

      resolve(
        buildProcessResult({
          config,
          durationMs,
          exitCode: code,
          stderr,
          stdout,
          status: code === 0 ? "success" : "failure",
          tool,
        }),
      );
    });
  });
}

function buildProcessResult(result: {
  config: HarnessConfig;
  durationMs: number;
  exitCode: number | null;
  status: ToolResult["status"];
  stderr: string;
  stdout: string;
  tool: "run_command" | "run_tests";
  content?: string;
}): ToolResult {
  const toolResult: ToolResult = {
    tool: result.tool,
    status: result.status,
    stdout: truncateText(result.stdout, result.config.outputLimits.stdoutChars),
    stderr: truncateText(result.stderr, result.config.outputLimits.stderrChars),
    exitCode: result.exitCode,
    durationMs: result.durationMs,
  };
  if (result.content !== undefined) {
    toolResult.content = result.content;
  }
  return toolResult;
}

function terminateProcess(pid: number | undefined): void {
  if (pid === undefined) {
    return;
  }

  if (process.platform === "win32") {
    execFile("taskkill", ["/pid", String(pid), "/t", "/f"], { windowsHide: true }, () => undefined);
    return;
  }

  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    try {
      process.kill(pid, "SIGTERM");
    } catch {
      // The process may already have exited between timeout and cleanup.
    }
  }
}
