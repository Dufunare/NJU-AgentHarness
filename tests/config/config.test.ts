import { mkdtemp, realpath, rm, writeFile, mkdir, symlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";

import { loadConfig } from "../../src/config/loadConfig.js";
import type { HarnessConfigInput } from "../../src/types.js";

const tempDirs: string[] = [];

async function makeTempDir(): Promise<string> {
  const rawDir = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-config-"));
  const dir = await realpath(rawDir);
  tempDirs.push(dir);
  return dir;
}

/**
 * Canonicalize an existing path so test expectations match the
 * realpath(…) canonicalization performed by `loadConfig`.
 *
 * On Windows `mkdtemp()` may return an 8.3 short-name alias
 * (e.g. `C:\\Users\\RUNNER~1\\…`) while `realpath()` resolves to the
 * full name (`C:\\Users\\runneradmin\\…`).  This helper ensures test
 * expected values use the same canonical form as the implementation.
 *
 * The path MUST already exist — canonical() calls realpath() directly
 * so a missing path fails the test rather than silently falling back
 * to path.resolve() (which does NOT resolve 8.3 short names).
 */
async function canonical(existingPath: string): Promise<string> {
  return realpath(existingPath);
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
    const rawConfigDir = await makeTempDir();
    await mkdir(path.join(rawConfigDir, "workspace"), { recursive: true });
    const configPath = await writeConfig(rawConfigDir, validInput());

    const config = await loadConfig(configPath);

    const configDir = await canonical(rawConfigDir);
    const workspace = await canonical(path.join(configDir, "workspace"));

    expect(config.testCommand).toBe("npm test");
    expect(config.outputLimits).toEqual({
      stdoutChars: 8000,
      stderrChars: 8000,
      fileContentChars: 16000,
    });
    expect(config.workspaceRoot).toBe(workspace);
    expect(config.llm).toEqual({
      provider: "scripted_mock",
      mockScriptPath: path.join(configDir, "examples", "mock-script.json"),
    });
    expect(config.memory.path).toBe(path.join(workspace, ".harness", "memory.json"));
    expect(config.trace.path).toBe(path.join(workspace, ".harness", "traces"));
  });

  test("defaults omitted memory and trace paths inside the canonical workspace", async () => {
    const configDir = await makeTempDir();
    const workspaceRaw = path.join(configDir, "workspace");
    await mkdir(workspaceRaw, { recursive: true });
    const workspace = await canonical(workspaceRaw);
    const input = validInput();
    delete input.memory;
    delete input.trace;
    const configPath = await writeConfig(configDir, input);

    const config = await loadConfig(configPath);

    expect(config.memory.path).toBe(path.join(workspace, ".harness", "memory.json"));
    expect(config.trace.path).toBe(path.join(workspace, ".harness", "traces"));
  });

  test("resolves explicit relative memory and trace paths from the config directory and requires workspace containment", async () => {
    const rawConfigDir = await makeTempDir();
    await mkdir(path.join(rawConfigDir, "project"), { recursive: true });
    const configPath = await writeConfig(
      rawConfigDir,
      validInput({
        workspaceRoot: "project",
        memory: { path: "project/state/memory.json" },
        trace: { path: "project/state/traces" },
      }),
    );

    const config = await loadConfig(configPath);

    const configDir = await canonical(rawConfigDir);
    expect(config.memory.path).toBe(path.join(configDir, "project", "state", "memory.json"));
    expect(config.trace.path).toBe(path.join(configDir, "project", "state", "traces"));
  });

  test("resolves explicit runtime paths through a symlinked config directory to the canonical workspace", async () => {
    const tempRoot = await makeTempDir();
    const realProjectRaw = path.join(tempRoot, "real-project");
    await mkdir(realProjectRaw, { recursive: true });
    const realProject = await canonical(realProjectRaw);
    const linkedProject = path.join(tempRoot, "linked-project");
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

  test("uses canonical realpath for workspace and config-derived paths (Windows 8.3 short-name regression)", async () => {
    // On Windows CI runners mkdtemp() may return an 8.3 short-name alias
    // (e.g. C:\\Users\\RUNNER~1\\…).  loadConfig calls realpath() on the
    // config file and workspace, so every returned path must use the
    // canonical form.  This test creates a directory through a symlink
    // (a reliable way to get two different names for the same filesystem
    // location on any platform) and asserts that loadConfig normalises
    // everything to the canonical real path.
    const tempRoot = await makeTempDir();
    const realDirRaw = path.join(tempRoot, "real");
    await mkdir(realDirRaw, { recursive: true });
    const realDir = await canonical(realDirRaw);
    const linkDir = path.join(tempRoot, "link");
    try {
      await symlink(realDir, linkDir, "junction");
    } catch {
      return; // symlink not supported on this platform — skip
    }

    const configPath = await writeConfig(
      linkDir,
      validInput({
        workspaceRoot: ".",
        memory: { path: ".harness/memory.json" },
        trace: { path: ".harness/traces" },
      }),
    );

    const config = await loadConfig(configPath);

    // All paths must resolve to the canonical realDir, never the linkDir.
    expect(config.workspaceRoot).toBe(realDir);
    expect(config.memory.path).toBe(path.join(realDir, ".harness", "memory.json"));
    expect(config.trace.path).toBe(path.join(realDir, ".harness", "traces"));
    expect(config.llm).toMatchObject({ provider: "scripted_mock" });
    if (config.llm.provider === "scripted_mock") {
      expect(config.llm.mockScriptPath).toBe(path.join(realDir, "examples", "mock-script.json"));
    }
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

describe("example config is runnable", () => {
  test("mockScriptPath in harness.config.example.json points to an existing file", async () => {
    const { readFile, access } = await import("node:fs/promises");
    const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
    const configPath = path.join(root, "harness.config.example.json");
    const raw = await readFile(configPath, "utf8");
    const parsed = JSON.parse(raw);

    expect(parsed.llm.provider).toBe("scripted_mock");
    const mockScriptPath = path.join(root, parsed.llm.mockScriptPath);
    await expect(access(mockScriptPath)).resolves.toBeUndefined();
  });

  test("full harness run completes with the example config", async () => {
    const { execSync } = await import("node:child_process");
    const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
    const configPath = path.join(root, "harness.config.example.json");
    const result = execSync(
      `node ${path.join(root, "dist", "src", "cli", "index.js")} run "Inspect the project README" --config ${configPath}`,
      { cwd: root, encoding: "utf8", timeout: 30000 },
    );
    expect(result).toContain("completed");
  });
});
