import { mkdtemp, rm, writeFile, mkdir, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { loadConfig } from "../../src/config/loadConfig.js";
import type { HarnessConfigInput } from "../../src/types.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-config-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

function validInput(overrides: Partial<HarnessConfigInput> = {}): HarnessConfigInput {
  return {
    workspaceRoot: "workspace",
    enabledTools: ["read_file", "write_file", "run_command", "run_tests"],
    testCommand: "npm test",
    commandTimeoutMs: 5000,
    maxRounds: 8,
    wallClockBudgetMs: 30000,
    feedbackRetryPolicy: { noProgressThreshold: 2 },
    outputLimits: { stdoutChars: 8000, stderrChars: 8000, fileContentChars: 16000 },
    approvalPolicy: { requireApprovalCommands: ["npm publish"] },
    llm: { provider: "scripted_mock", mockScriptPath: "examples/mock-script.json" },
    memory: { path: "workspace/.harness/memory.json" },
    trace: { path: "workspace/.harness/traces" },
    ...overrides,
  };
}

async function writeConfig(dir: string, input: unknown): Promise<string> {
  const configPath = path.join(dir, "harness.config.json");
  await writeFile(configPath, `${JSON.stringify(input, null, 2)}\n`, "utf8");
  return configPath;
}

describe("loadConfig", () => {
  test("normalizes a valid scripted mock config relative to the config directory", async () => {
    const configDir = await makeTempDir();
    await mkdir(path.join(configDir, "workspace"), { recursive: true });
    const configPath = await writeConfig(configDir, validInput());

    const config = await loadConfig(configPath);

    expect(config.testCommand).toBe("npm test");
    expect(config.outputLimits).toEqual({
      stdoutChars: 8000,
      stderrChars: 8000,
      fileContentChars: 16000,
    });
    expect(config.workspaceRoot).toBe(path.join(configDir, "workspace"));
    expect(config.llm).toEqual({
      provider: "scripted_mock",
      mockScriptPath: path.join(configDir, "examples", "mock-script.json"),
    });
    expect(config.memory.path).toBe(path.join(configDir, "workspace", ".harness", "memory.json"));
    expect(config.trace.path).toBe(path.join(configDir, "workspace", ".harness", "traces"));
  });

  test("defaults omitted memory and trace paths inside the canonical workspace", async () => {
    const configDir = await makeTempDir();
    const workspace = path.join(configDir, "workspace");
    await mkdir(workspace, { recursive: true });
    const input = validInput();
    delete input.memory;
    delete input.trace;
    const configPath = await writeConfig(configDir, input);

    const config = await loadConfig(configPath);

    expect(config.memory.path).toBe(path.join(workspace, ".harness", "memory.json"));
    expect(config.trace.path).toBe(path.join(workspace, ".harness", "traces"));
  });

  test("resolves explicit relative memory and trace paths from the config directory and requires workspace containment", async () => {
    const configDir = await makeTempDir();
    await mkdir(path.join(configDir, "project"), { recursive: true });
    const configPath = await writeConfig(
      configDir,
      validInput({
        workspaceRoot: "project",
        memory: { path: "project/state/memory.json" },
        trace: { path: "project/state/traces" },
      }),
    );

    const config = await loadConfig(configPath);

    expect(config.memory.path).toBe(path.join(configDir, "project", "state", "memory.json"));
    expect(config.trace.path).toBe(path.join(configDir, "project", "state", "traces"));
  });

  test("resolves explicit runtime paths through a symlinked config directory to the canonical workspace", async () => {
    const tempRoot = await makeTempDir();
    const realProject = path.join(tempRoot, "real-project");
    const linkedProject = path.join(tempRoot, "linked-project");
    await mkdir(realProject, { recursive: true });
    try {
      await symlink(realProject, linkedProject, "junction");
    } catch {
      return;
    }
    const configPath = await writeConfig(
      linkedProject,
      validInput({
        workspaceRoot: ".",
        memory: { path: ".harness/memory.json" },
        trace: { path: ".harness/traces" },
      }),
    );

    const config = await loadConfig(configPath);

    expect(config.workspaceRoot).toBe(realProject);
    expect(config.memory.path).toBe(path.join(realProject, ".harness", "memory.json"));
    expect(config.trace.path).toBe(path.join(realProject, ".harness", "traces"));
  });

  test("rejects explicit runtime paths that point through a symlinked config directory outside the canonical workspace", async () => {
    const tempRoot = await makeTempDir();
    const realProject = path.join(tempRoot, "real-project");
    const linkedProject = path.join(tempRoot, "linked-project");
    const outside = path.join(tempRoot, "outside");
    await mkdir(realProject, { recursive: true });
    await mkdir(outside, { recursive: true });
    try {
      await symlink(realProject, linkedProject, "junction");
    } catch {
      return;
    }
    const configPath = await writeConfig(
      linkedProject,
      validInput({
        workspaceRoot: ".",
        memory: { path: "../outside/memory.json" },
      }),
    );

    await expect(loadConfig(configPath)).rejects.toThrow(/memory\.path/);
  });

  test("rejects required-field and numeric-boundary violations", async () => {
    const configDir = await makeTempDir();
    await mkdir(path.join(configDir, "workspace"), { recursive: true });
    const withoutTestCommand = validInput();
    delete (withoutTestCommand as Partial<HarnessConfigInput>).testCommand;
    const missingPath = await writeConfig(configDir, withoutTestCommand);
    await expect(loadConfig(missingPath)).rejects.toThrow(/testCommand/);

    const invalidLimitPath = await writeConfig(
      configDir,
      validInput({ outputLimits: { stdoutChars: 0, stderrChars: 8000, fileContentChars: 16000 } }),
    );
    await expect(loadConfig(invalidLimitPath)).rejects.toThrow(/stdoutChars/);
  });

  test("rejects memory and trace paths that normalize outside the workspace", async () => {
    const configDir = await makeTempDir();
    await mkdir(path.join(configDir, "workspace"), { recursive: true });

    await expect(
      loadConfig(await writeConfig(configDir, validInput({ memory: { path: "outside-memory.json" } }))),
    ).rejects.toThrow(/memory\.path/);

    await expect(
      loadConfig(await writeConfig(configDir, validInput({ trace: { path: "outside-traces" } }))),
    ).rejects.toThrow(/trace\.path/);
  });

  test("rejects unknown fields in every config object", async () => {
    const configDir = await makeTempDir();
    await mkdir(path.join(configDir, "workspace"), { recursive: true });

    const strictCases: unknown[] = [
      { ...validInput(), extra: true },
      { ...validInput(), feedbackRetryPolicy: { noProgressThreshold: 2, extra: true } },
      { ...validInput(), outputLimits: { stdoutChars: 8000, stderrChars: 8000, fileContentChars: 16000, extra: true } },
      { ...validInput(), approvalPolicy: { requireApprovalCommands: ["npm publish"], extra: true } },
      { ...validInput(), llm: { provider: "scripted_mock", mockScriptPath: "examples/mock-script.json", extra: true } },
      {
        ...validInput(),
        llm: {
          provider: "openai_compatible",
          baseUrl: "https://example.test/v1",
          model: "mock",
          credentialRef: "ci",
          timeoutMs: 1000,
          extra: true,
        },
      },
      { ...validInput(), memory: { path: "workspace/.harness/memory.json", extra: true } },
      { ...validInput(), trace: { path: "workspace/.harness/traces", extra: true } },
    ];

    for (const input of strictCases) {
      await expect(loadConfig(await writeConfig(configDir, input))).rejects.toThrow(/extra/);
    }
  });

  test("rejects recursively discovered sensitive keys before schema parsing", async () => {
    const configDir = await makeTempDir();
    await mkdir(path.join(configDir, "workspace"), { recursive: true });

    const sensitiveCases: Array<{ input: unknown; pattern: RegExp }> = [
      {
        input: {
          ...validInput(),
          metadata: {
            nested: {
              "api-key": "not allowed",
            },
          },
        },
        pattern: /sensitive key.*metadata\.nested\.api-key/i,
      },
      {
        input: { ...validInput(), nested: { API_KEY: "not allowed" } },
        pattern: /sensitive key.*nested\.API_KEY/i,
      },
      {
        input: { ...validInput(), nested: [{ token: "not allowed" }] },
        pattern: /sensitive key.*nested\.0\.token/i,
      },
      {
        input: { ...validInput(), nested: { secret: "not allowed" } },
        pattern: /sensitive key.*nested\.secret/i,
      },
      {
        input: { ...validInput(), nested: { password: "not allowed" } },
        pattern: /sensitive key.*nested\.password/i,
      },
    ];

    for (const { input, pattern } of sensitiveCases) {
      await expect(loadConfig(await writeConfig(configDir, input))).rejects.toThrow(pattern);
    }
  });

  test("uses exact normalized sensitive-key matching without substring matches", async () => {
    const configDir = await makeTempDir();
    await mkdir(path.join(configDir, "workspace"), { recursive: true });

    await expectUnknownFieldError(
      loadConfig(
        await writeConfig(configDir, {
          ...validInput(),
          llm: { provider: "openai_compatible", baseUrl: "https://example.test/v1", model: "mock", credentialRef: "ci", timeoutMs: 1000 },
          outputLimits: { stdoutChars: 8000, stderrChars: 8000, fileContentChars: 16000, tokenLimit: 10 },
        }),
      ),
      "tokenLimit",
    );

    await expect(
      loadConfig(await writeConfig(configDir, { ...validInput(), llm: { provider: "scripted_mock", mockScriptPath: "x.json", "pass.word": "nope" } })),
    ).rejects.toThrow(/sensitive key.*llm\.pass\.word/i);
  });
});

async function expectUnknownFieldError(promise: Promise<unknown>, fieldName: string): Promise<void> {
  await expect(promise).rejects.toThrow(fieldName);
  await expect(promise).rejects.not.toThrow(/sensitive key/i);
}
