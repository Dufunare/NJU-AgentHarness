import { exec, execFile } from "node:child_process";

import type { HarnessConfig, ToolResult } from "../types.js";
import type { CallToolAction } from "./toolTypes.js";
import { truncateText } from "./toolTypes.js";

type ExecError = Error & {
  code?: number | string | null;
  killed?: boolean;
  signal?: NodeJS.Signals | null;
};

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
    const child = exec(
      command,
      {
        cwd: config.workspaceRoot,
        windowsHide: true,
        maxBuffer: 10 * 1024 * 1024,
      },
      (error: ExecError | null, stdout, stderr) => {
        const durationMs = Date.now() - started;
        const stdoutExcerpt = truncateText(stdout, config.outputLimits.stdoutChars);
        const stderrExcerpt = truncateText(stderr, config.outputLimits.stderrChars);

        clearTimeout(timeout);

        if (timedOut) {
          resolve({
            tool,
            status: "timeout",
            content: `Command timed out after ${config.commandTimeoutMs}ms.`,
            stdout: stdoutExcerpt,
            stderr: stderrExcerpt,
            exitCode: null,
            durationMs,
          });
          return;
        }

        const exitCode = error === null ? 0 : typeof error.code === "number" ? error.code : null;

        resolve({
          tool,
          status: error === null ? "success" : "failure",
          stdout: stdoutExcerpt,
          stderr: stderrExcerpt,
          exitCode,
          durationMs,
        });
      },
    );

    const timeout = setTimeout(() => {
      timedOut = true;
      terminateProcess(child.pid);
    }, config.commandTimeoutMs);
  });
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
