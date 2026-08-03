import { describe, it, expect } from "vitest";
import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import { loadConfig } from "../../src/config/loadConfig.js";

// Helper: create a temp directory with a harness.config.json file
async function withConfigFile(
  config: Record<string, unknown>,
): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "harness-config-test-"));
  const filePath = path.join(dir, "harness.config.json");
  await fs.writeFile(filePath, JSON.stringify(config, null, 2));
  return filePath;
}

// Minimal valid config
function validConfig(): Record<string, unknown> {
  return {
    workspaceRoot: ".",
    enabledTools: ["read_file", "write_file", "run_command", "run_tests"],
    testCommand: "npm test",
    commandTimeoutMs: 5000,
    maxRounds: 8,
    wallClockBudgetMs: 30000,
    feedbackRetryPolicy: { noProgressThreshold: 2 },
    outputLimits: { stdoutChars: 8000, stderrChars: 8000, fileContentChars: 16000 },
    approvalPolicy: { requireApprovalCommands: ["npm publish"] },
    llm: { provider: "scripted_mock", mockScriptPath: "examples/mock-script.json" },
    memory: { path: ".harness/memory.json" },
    trace: { path: ".harness/traces" },
  };
}

describe("Config Loader", () => {
  // ---- Valid Config ----

  it("loads a valid config with all required fields", async () => {
    const configPath = await withConfigFile(validConfig());
    const result = await loadConfig(configPath);

    expect(result.workspaceRoot).toBeDefined();
    expect(result.testCommand).toBe("npm test");
    expect(result.outputLimits.stdoutChars).toBe(8000);
    expect(result.outputLimits.stderrChars).toBe(8000);
    expect(result.outputLimits.fileContentChars).toBe(16000);
    expect(result.maxRounds).toBe(8);
    expect(result.wallClockBudgetMs).toBe(30000);
    expect(result.feedbackRetryPolicy.noProgressThreshold).toBe(2);
    expect(result.enabledTools).toEqual([
      "read_file",
      "write_file",
      "run_command",
      "run_tests",
    ]);
  });

  it("loads a config with openai_compatible provider", async () => {
    const config = {
      ...validConfig(),
      llm: {
        provider: "openai_compatible",
        baseUrl: "https://api.example.com/v1",
        model: "test-model",
        credentialRef: "my-credential",
        timeoutMs: 30000,
      },
    };
    const configPath = await withConfigFile(config);
    const result = await loadConfig(configPath);

    expect(result.llm.provider).toBe("openai_compatible");
  });

  // ---- Missing required fields ----

  it("rejects config with missing testCommand", async () => {
    const config = { ...validConfig() };
    delete (config as Record<string, unknown>).testCommand;
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  it("rejects config with missing outputLimits", async () => {
    const config = { ...validConfig() };
    delete (config as Record<string, unknown>).outputLimits;
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  it("rejects config with missing workspaceRoot", async () => {
    const config = { ...validConfig() };
    delete (config as Record<string, unknown>).workspaceRoot;
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  // ---- Invalid output limits ----

  it("rejects negative outputLimits.stdoutChars", async () => {
    const config = {
      ...validConfig(),
      outputLimits: { stdoutChars: -1, stderrChars: 8000, fileContentChars: 16000 },
    };
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  it("rejects zero outputLimits.stdoutChars", async () => {
    const config = {
      ...validConfig(),
      outputLimits: { stdoutChars: 0, stderrChars: 8000, fileContentChars: 16000 },
    };
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  it("rejects missing outputLimits.stdoutChars", async () => {
    const config = {
      ...validConfig(),
      outputLimits: { stderrChars: 8000, fileContentChars: 16000 },
    };
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  // ---- Raw secret rejection ----

  it("rejects config with raw apiKey field", async () => {
    const config = {
      ...validConfig(),
      apiKey: "sk-1234567890abcdef",
    };
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  it("rejects config with raw apiKey in llm section", async () => {
    const config = {
      ...validConfig(),
      llm: {
        provider: "scripted_mock",
        mockScriptPath: "examples/mock-script.json",
        apiKey: "sk-secret-key",
      },
    };
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  // ---- Path normalization ----

  it("normalizes workspaceRoot relative to config directory", async () => {
    const config = {
      ...validConfig(),
      workspaceRoot: "my-project",
      memory: { path: "my-project/.harness/memory.json" },
      trace: { path: "my-project/.harness/traces" },
    };
    const configPath = await withConfigFile(config);
    const result = await loadConfig(configPath);

    const configDir = path.dirname(configPath);
    expect(path.isAbsolute(result.workspaceRoot)).toBe(true);
    expect(result.workspaceRoot).toBe(path.resolve(configDir, "my-project"));
  });

  it("normalizes mockScriptPath relative to config directory", async () => {
    const config = {
      ...validConfig(),
      llm: { provider: "scripted_mock", mockScriptPath: "scripts/mock.json" },
    };
    const configPath = await withConfigFile(config);
    const result = await loadConfig(configPath);

    if (result.llm.provider === "scripted_mock") {
      const configDir = path.dirname(configPath);
      expect(path.isAbsolute(result.llm.mockScriptPath)).toBe(true);
      expect(result.llm.mockScriptPath).toBe(
        path.resolve(configDir, "scripts/mock.json"),
      );
    }
  });

  it("normalizes memory.path relative to config directory", async () => {
    const config = { ...validConfig(), memory: { path: "data/memory.json" } };
    const configPath = await withConfigFile(config);
    const result = await loadConfig(configPath);

    const configDir = path.dirname(configPath);
    expect(path.isAbsolute(result.memory.path)).toBe(true);
    expect(result.memory.path).toBe(path.resolve(configDir, "data/memory.json"));
  });

  it("normalizes trace.path relative to config directory", async () => {
    const config = { ...validConfig(), trace: { path: "data/traces" } };
    const configPath = await withConfigFile(config);
    const result = await loadConfig(configPath);

    const configDir = path.dirname(configPath);
    expect(path.isAbsolute(result.trace.path)).toBe(true);
    expect(result.trace.path).toBe(path.resolve(configDir, "data/traces"));
  });

  it("keeps absolute workspaceRoot unchanged", async () => {
    const config = {
      ...validConfig(),
      workspaceRoot: "/tmp/absolute-project",
      memory: { path: "/tmp/absolute-project/.harness/memory.json" },
      trace: { path: "/tmp/absolute-project/.harness/traces" },
    };
    const configPath = await withConfigFile(config);
    const result = await loadConfig(configPath);

    expect(result.workspaceRoot).toBe("/tmp/absolute-project");
  });

  // ---- Paths outside workspace ----

  it("rejects memory.path outside workspace", async () => {
    const config = {
      ...validConfig(),
      workspaceRoot: "/tmp/ws",
      memory: { path: "/etc/passwd" },
    };
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  it("rejects trace.path outside workspace", async () => {
    const config = {
      ...validConfig(),
      workspaceRoot: "/tmp/ws",
      trace: { path: "/etc/traces" },
    };
    const configPath = await withConfigFile(config);

    await expect(loadConfig(configPath)).rejects.toThrow();
  });

  // ---- Edge cases ----

  it("rejects non-existent config file", async () => {
    await expect(loadConfig("/nonexistent/path/config.json")).rejects.toThrow();
  });

  it("rejects invalid JSON config file", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "harness-config-test-"));
    const filePath = path.join(dir, "harness.config.json");
    await fs.writeFile(filePath, "not valid json {{{");

    await expect(loadConfig(filePath)).rejects.toThrow();
  });
});