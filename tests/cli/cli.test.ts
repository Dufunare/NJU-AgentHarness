import { describe, expect, test } from "vitest";

import { createCli, type CliDependencies } from "../../src/cli/index.js";
import type { HarnessConfig, RunResult, TraceEntry } from "../../src/types.js";

const config = { llm: { provider: "scripted_mock" }, trace: { path: "traces" } } as HarnessConfig;
const completed: RunResult = {
  runId: "run-1", status: "completed", stopReason: "completed", rounds: 1, traceId: "trace-1", finalMessage: "Finished", summary: "Finished",
};

describe("functional CLI", () => {
  test("run loads config and executes the core", async () => {
    const calls: string[] = [];
    const result = await execute(["run", "--config", "demo.json", "fix the test"], {
      loadConfig: async (file) => { calls.push(`config:${file}`); return config; },
      createCore: async () => core({ run: async (goal) => { calls.push(`run:${goal}`); return completed; } }),
    });

    expect(result).toMatchObject({ exitCode: 0 });
    expect(calls).toEqual(["config:demo.json", "run:fix the test"]);
    expect(result.output).toContain('"runId": "run-1"');
  });

  test("run returns approval-required exit code and dangerous-denied exit code from persisted trace summaries", async () => {
    const approval = { ...completed, status: "waiting_for_approval" as const, stopReason: "waiting_for_approval" as const, approvalId: "approval-7" };
    const waiting = await execute(["run", "--config", "demo.json", "risky"], { createCore: async () => core({ run: async () => approval }) });
    const denied = await execute(["run", "--config", "demo.json", "risky"], {
      createCore: async () => core({ run: async () => completed }),
      createTraceStore: () => ({ read: async () => [{ round: 1, timestamp: "now", feedbackResult: { classification: "guardrail_blocked" } } as TraceEntry] }),
    });

    expect(waiting.exitCode).toBe(3);
    expect(waiting.output).toContain("approval-7");
    expect(denied.exitCode).toBe(4);
  });

  test("approve and reject forward the public approval token to HarnessCore without reading approval storage", async () => {
    const calls: string[] = [];
    const dependencies: Partial<CliDependencies> = {
      createCore: async () => core({
        run: async () => completed,
        approvePendingAction: async (runId, approvalId) => { calls.push(`approve:${runId}:${approvalId}`); return completed; },
        rejectPendingAction: async (runId, approvalId) => { calls.push(`reject:${runId}:${approvalId}`); return completed; },
      }),
    };

    expect((await execute(["approve", "run-2", "approval-public"], dependencies)).exitCode).toBe(0);
    expect((await execute(["reject", "run-2", "approval-public"], dependencies)).exitCode).toBe(0);
    expect(calls).toEqual(["approve:run-2:approval-public", "reject:run-2:approval-public"]);
  });

  test("demo renders real run results and trace summaries", async () => {
    const trace: TraceEntry[] = [{ round: 1, timestamp: "now", feedbackResult: { classification: "guardrail_blocked" } } as TraceEntry];
    const result = await execute(["demo", "guardrail-block"], {
      runDemoScenario: async () => ({ runResult: completed, traceEntries: trace }),
    });

    expect(result.exitCode).toBe(4);
    expect(result.output).toContain('"runResult"');
    expect(result.output).toContain('"traceEntries"');
  });

  test("demo approval-flow renders the deterministic approved continuation", async () => {
    const result = await execute(["demo", "approval-flow"], {
      runApprovalDemo: async () => ({ waiting: { ...completed, status: "waiting_for_approval", stopReason: "waiting_for_approval", approvalId: "public-token" }, runResult: completed, traceEntries: [] }),
    });

    expect(result.exitCode).toBe(0);
    expect(result.output).toContain('"waiting"');
    expect(result.output).toContain("public-token");
  });

  test("trace reads the persisted trace for the requested run id", async () => {
    let readRunId: string | undefined;
    const result = await execute(["trace", "run-9", "--config", "demo.json"], {
      createTraceStore: () => ({ read: async (runId) => { readRunId = runId; return []; } }),
    });

    expect(result.exitCode).toBe(0);
    expect(readRunId).toBe("run-9");
  });

  test("config and provider commands return stable configuration and failure exit codes", async () => {
    const invalid = await execute(["config", "validate", "--config", "bad.json"], { loadConfig: async () => { throw new Error("Invalid config"); } });
    const missingCredential = await execute(["provider", "check", "--config", "demo.json"], {
      loadConfig: async () => ({ ...config, llm: { provider: "openai_compatible", credentialRef: "OPENAI_API_KEY" } } as HarnessConfig),
      credentials: { status: async () => ({ present: false }), set: async () => undefined, clear: async () => undefined, get: async () => undefined },
    });

    expect(invalid.exitCode).toBe(2);
    expect(missingCredential.exitCode).toBe(1);
  });

  test("credential set uses a hidden prompt and never writes the secret", async () => {
    let saved: string | undefined;
    let promptMessage: string | undefined;
    const result = await execute(["provider", "credential", "set", "OPENAI_API_KEY"], {
      prompt: { hidden: async (message) => { promptMessage = message; return "top-secret"; } },
      credentials: { set: async (_ref, secret) => { saved = secret; }, status: async () => ({ present: false }), clear: async () => undefined, get: async () => undefined },
    });

    expect(result.exitCode).toBe(0);
    expect(saved).toBe("top-secret");
    expect(promptMessage).toBe("Enter provider credential:");
    expect(result.output).not.toContain("top-secret");
  });

  test("credential storage failures do not expose the entered secret", async () => {
    const secret = "synthetic-secret";
    const result = await execute(["provider", "credential", "set", "OPENAI_API_KEY"], {
      prompt: { hidden: async () => secret },
      credentials: { set: async () => { throw new Error(`keychain rejected ${secret}`); }, status: async () => ({ present: false }), clear: async () => undefined, get: async () => undefined },
    });

    expect(result.exitCode).toBe(1);
    expect(result.output).not.toContain(secret);
  });

  test("credential status and clear use the credential store", async () => {
    const calls: string[] = [];
    const credentials = {
      set: async () => undefined,
      status: async (ref: string) => { calls.push(`status:${ref}`); return { present: true }; },
      clear: async (ref: string) => { calls.push(`clear:${ref}`); },
      get: async () => undefined,
    };

    const status = await execute(["provider", "credential", "status", "OPENAI_API_KEY"], { credentials });
    const clear = await execute(["provider", "credential", "clear", "OPENAI_API_KEY"], { credentials });

    expect(status.exitCode).toBe(0);
    expect(clear.exitCode).toBe(0);
    expect(calls).toEqual(["status:OPENAI_API_KEY", "clear:OPENAI_API_KEY"]);
  });

  test("provider check succeeds for scripted and configured credentials", async () => {
    const scripted = await execute(["provider", "check", "--config", "demo.json"]);
    const configured = await execute(["provider", "check", "--config", "demo.json"], {
      loadConfig: async () => ({ ...config, llm: { provider: "openai_compatible", credentialRef: "OPENAI_API_KEY" } } as HarnessConfig),
      credentials: { set: async () => undefined, status: async () => ({ present: true }), clear: async () => undefined, get: async () => undefined },
    });

    expect(scripted.exitCode).toBe(0);
    expect(configured.exitCode).toBe(0);
  });

  test("unknown commands are usage errors while help succeeds", async () => {
    const unknown = await execute(["definitely-not-a-command"]);
    const help = await execute(["--help"]);

    expect(unknown.exitCode).toBe(2);
    expect(help.exitCode).toBe(0);
  });

  test("a literal --help goal after -- preserves the command failure exit code", async () => {
    const result = await execute(["run", "--config", "missing-config.json", "--", "--help"], {
      loadConfig: async () => { throw new Error("Missing config"); },
    });

    expect(result.exitCode).toBe(2);
    expect(result.output).toContain("Configuration error");
  });

  test("supports a version smoke command", async () => {
    const result = await execute(["--version"]);
    expect(result.exitCode).toBe(0);
    expect(result.output).toContain("0.1.0");
  });
});

async function execute(argv: string[], overrides: Partial<CliDependencies> = {}): Promise<{ exitCode: number; output: string }> {
  const lines: string[] = [];
  const cli = createCli({
    loadConfig: async () => config,
    createCore: async () => core({ run: async () => completed }),
    createTraceStore: () => ({ read: async () => [] }),
    credentials: { set: async () => undefined, status: async () => ({ present: true }), clear: async () => undefined, get: async () => undefined },
    prompt: { hidden: async () => undefined },
    output: { write: (line) => lines.push(line) },
    ...overrides,
  });
  const exitCode = await cli.run(argv);
  return { exitCode, output: lines.join("\n") };
}

function core(overrides: Partial<Awaited<ReturnType<CliDependencies["createCore"]>>>): Awaited<ReturnType<CliDependencies["createCore"]>> {
  return {
    run: async () => completed,
    approvePendingAction: async () => completed,
    rejectPendingAction: async () => completed,
    ...overrides,
  };
}
