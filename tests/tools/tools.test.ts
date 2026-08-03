import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { tmpdir } from "node:os";

import { afterEach, describe, expect, test } from "vitest";

import { parseAgentResponse } from "../../src/llm/actionParser.js";
import { createToolRegistry } from "../../src/tools/toolRegistry.js";
import type { Action, HarnessConfig, LlmOutput, ToolName } from "../../src/types.js";

const allTools: ToolName[] = ["read_file", "write_file", "run_command", "run_tests"];

const tempRoots: string[] = [];

afterEach(async () => {
  await Promise.all(tempRoots.splice(0).map((root) => rm(root, { force: true, maxRetries: 5, recursive: true, retryDelay: 50 })));
});

describe("tool action parsing", () => {
  test("returns invalid for disabled tools", () => {
    const decision = parseAgentResponse(output({ type: "call_tool", tool: "run_command", args: { command: "npm test" } }), ["read_file"], 1);

    expect(decision.action).toMatchObject({ type: "invalid" });
  });

  test("returns invalid for unknown tools", () => {
    const decision = parseAgentResponse(output({ type: "call_tool", tool: "delete_file", args: { path: "a.txt" } }), allTools, 1);

    expect(decision.action).toMatchObject({ type: "invalid" });
  });

  test("returns invalid when run_tests includes extra arguments", () => {
    const decision = parseAgentResponse(output({ type: "call_tool", tool: "run_tests", args: { command: "npm test" } }), allTools, 1);

    expect(decision.action).toMatchObject({ type: "invalid" });
  });
});

describe("tool registry dispatch", () => {
  test("rejects non-call_tool actions at runtime", async () => {
    const registry = createToolRegistry();
    const config = await testConfig();

    const invalidAction = { type: "done", summary: "finished" } as unknown as Action & { type: "call_tool" };

    await expect(registry.dispatch(invalidAction, config)).rejects.toThrow(/call_tool/);
  });

  test("rejects tools that are disabled in config", async () => {
    const registry = createToolRegistry();
    const config = await testConfig({ enabledTools: ["read_file"] });

    await expect(
      registry.dispatch({ type: "call_tool", tool: "run_command", args: { command: "node --version" } }, config),
    ).rejects.toThrow(/not enabled/);
  });
});

describe("file tools", () => {
  test("read_file returns file content truncated by fileContentChars", async () => {
    const registry = createToolRegistry();
    const config = await testConfig({ outputLimits: { stdoutChars: 1000, stderrChars: 1000, fileContentChars: 5 } });
    await registry.dispatch({ type: "call_tool", tool: "write_file", args: { path: "sample.txt", content: "abcdefghi" } }, config);

    const result = await registry.dispatch({ type: "call_tool", tool: "read_file", args: { path: "sample.txt" } }, config);

    expect(result).toMatchObject({
      tool: "read_file",
      status: "success",
      content: "abcde[TRUNCATED]",
      exitCode: null,
    });
  });

  test("write_file writes full content but returns a bounded excerpt", async () => {
    const registry = createToolRegistry();
    const config = await testConfig({ outputLimits: { stdoutChars: 1000, stderrChars: 1000, fileContentChars: 4 } });

    const result = await registry.dispatch({ type: "call_tool", tool: "write_file", args: { path: "nested/out.txt", content: "contents" } }, config);
    const saved = await readFile(join(config.workspaceRoot, "nested", "out.txt"), "utf8");

    expect(saved).toBe("contents");
    expect(result).toMatchObject({
      tool: "write_file",
      status: "success",
      content: "cont[TRUNCATED]",
      exitCode: null,
    });
  });

  test("file tools reject lexical workspace escapes", async () => {
    const registry = createToolRegistry();
    const config = await testConfig();
    const outsideName = `${basename(config.workspaceRoot)}-outside.txt`;
    const outsidePath = join(config.workspaceRoot, "..", outsideName);
    await rm(outsidePath, { force: true });

    const writeResult = await registry.dispatch({ type: "call_tool", tool: "write_file", args: { path: `../${outsideName}`, content: "escape" } }, config);
    const readResult = await registry.dispatch({ type: "call_tool", tool: "read_file", args: { path: outsidePath } }, config);

    expect(writeResult).toMatchObject({
      tool: "write_file",
      status: "failure",
      exitCode: null,
    });
    await expect(stat(outsidePath)).rejects.toThrow();
    expect(readResult).toMatchObject({
      tool: "read_file",
      status: "failure",
      exitCode: null,
    });
  });
});

describe("command tools", () => {
  test("run_command truncates stdout and stderr with a marker", async () => {
    const registry = createToolRegistry();
    const config = await testConfig({ outputLimits: { stdoutChars: 4, stderrChars: 3, fileContentChars: 1000 } });

    const result = await registry.dispatch(
      {
        type: "call_tool",
        tool: "run_command",
        args: { command: `node -e "console.log('stdout-long'); console.error('stderr-long')"` },
      },
      config,
    );

    expect(result).toMatchObject({
      tool: "run_command",
      status: "success",
      stdout: "stdo[TRUNCATED]",
      stderr: "std[TRUNCATED]",
      exitCode: 0,
    });
  });

  test("run_command returns failures as data", async () => {
    const registry = createToolRegistry();
    const config = await testConfig();

    const result = await registry.dispatch(
      { type: "call_tool", tool: "run_command", args: { command: `node -e "process.exit(7)"` } },
      config,
    );

    expect(result).toMatchObject({
      tool: "run_command",
      status: "failure",
      exitCode: 7,
    });
  });

  test("run_command treats nonnumeric exec errors as failures", async () => {
    const registry = createToolRegistry();
    const config = await testConfig({ outputLimits: { stdoutChars: 10, stderrChars: 10, fileContentChars: 1000 } });

    const result = await registry.dispatch(
      { type: "call_tool", tool: "run_command", args: { command: `node -e "process.stdout.write('x'.repeat(11 * 1024 * 1024))"` } },
      config,
    );

    expect(result).toMatchObject({
      tool: "run_command",
      status: "failure",
      exitCode: null,
      stdout: "xxxxxxxxxx[TRUNCATED]",
    });
  });

  test("run_command does not classify external SIGTERM as a harness timeout", async () => {
    const registry = createToolRegistry();
    const config = await testConfig({ commandTimeoutMs: 1000 });

    const result = await registry.dispatch(
      { type: "call_tool", tool: "run_command", args: { command: `node -e "process.kill(process.pid, 'SIGTERM')"` } },
      config,
    );

    expect(result).toMatchObject({
      tool: "run_command",
      status: "failure",
    });
    expect(result.status).not.toBe("timeout");
  });

  test("run_command timeout returns timeout status with stable metadata", async () => {
    const registry = createToolRegistry();
    const config = await testConfig({ commandTimeoutMs: 50 });

    const result = await registry.dispatch(
      { type: "call_tool", tool: "run_command", args: { command: `node -e "setTimeout(() => {}, 1000)"` } },
      config,
    );

    expect(result).toMatchObject({
      tool: "run_command",
      status: "timeout",
      content: "Command timed out after 50ms.",
      exitCode: null,
    });
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  test("run_tests executes config.testCommand and ignores any agent-supplied command", async () => {
    const registry = createToolRegistry();
    const config = await testConfig({ testCommand: `node -e "console.log('configured-tests')"` });

    const result = await registry.dispatch(
      { type: "call_tool", tool: "run_tests", args: { command: `node -e "console.log('agent-command')"` } as never },
      config,
    );

    expect(result).toMatchObject({
      tool: "run_tests",
      status: "success",
      stdout: "configured-tests\n",
      exitCode: 0,
    });
    expect(result.stdout).not.toContain("agent-command");
  });
});

function output(action: unknown): LlmOutput {
  return {
    message: "message",
    action,
    raw: { action },
  };
}

async function testConfig(overrides: Partial<HarnessConfig> = {}): Promise<HarnessConfig> {
  const workspaceRoot = await mkdtemp(join(tmpdir(), "nju-agent-harness-tools-"));
  tempRoots.push(workspaceRoot);

  return {
    workspaceRoot,
    enabledTools: allTools,
    testCommand: `node -e "console.log('tests')"`,
    commandTimeoutMs: 1000,
    maxRounds: 5,
    wallClockBudgetMs: 5000,
    feedbackRetryPolicy: { noProgressThreshold: 2 },
    outputLimits: { stdoutChars: 1000, stderrChars: 1000, fileContentChars: 1000 },
    approvalPolicy: { requireApprovalCommands: [] },
    llm: { provider: "scripted_mock", mockScriptPath: join(workspaceRoot, "mock.json") },
    memory: { path: join(workspaceRoot, ".harness", "memory.json") },
    trace: { path: join(workspaceRoot, ".harness", "traces") },
    ...overrides,
  };
}
