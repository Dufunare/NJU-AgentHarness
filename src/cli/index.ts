import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { Command } from "commander";

import { FileApprovalStore } from "../approvals/approvalStore.js";
import { FileRunSnapshotStore } from "../approvals/runSnapshotStore.js";
import { loadConfig } from "../config/loadConfig.js";
import { HarnessCore } from "../core/harnessCore.js";
import { CredentialStore, ensureProviderCredential, type CredentialPrompt } from "../credentials/store.js";
import { runApprovalDemo, runDemoScenario, type DemoScenarioName } from "../demos/scenarios.js";
import { createFeedbackEngine } from "../feedback/engine.js";
import { createGovernanceEngine } from "../governance/governance.js";
import { OpenAICompatibleProvider, type OpenAICompatibleTransport } from "../llm/openaiCompatible.js";
import { ScriptedMockLLM, type ScriptedMockStep } from "../llm/scriptedMock.js";
import { JsonMemoryStore } from "../memory/memoryStore.js";
import { redactSecrets } from "../trace/redact.js";
import { createToolRegistry } from "../tools/toolRegistry.js";
import { JsonTraceStore } from "../trace/traceStore.js";
import type { HarnessConfig, RunResult, TraceEntry } from "../types.js";

type CliCore = Pick<HarnessCore, "run" | "approvePendingAction" | "rejectPendingAction">;
type CliCredentials = Pick<CredentialStore, "set" | "status" | "clear" | "get">;
type CliTraceStore = Pick<JsonTraceStore, "read">;
type MaybePromise<T> = T | Promise<T>;

export type CliOutput = { write(message: string): void };

export type CliDependencies = {
  loadConfig: (configPath: string) => Promise<HarnessConfig>;
  createCore: (config: HarnessConfig) => Promise<CliCore>;
  createTraceStore: (config: HarnessConfig) => MaybePromise<CliTraceStore>;
  credentials: CliCredentials;
  prompt: CredentialPrompt;
  output: CliOutput;
  runDemoScenario: (name: DemoScenarioName) => ReturnType<typeof runDemoScenario>;
  runApprovalDemo: (resolution: "approve" | "reject") => ReturnType<typeof runApprovalDemo>;
};

export type HarnessCli = { run(argv: string[]): Promise<number> };

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const EXIT_USAGE = 2;
const EXIT_APPROVAL_REQUIRED = 3;
const EXIT_DANGEROUS_DENIED = 4;
const defaultConfigPath = "harness.config.json";

export function createCli(overrides: Partial<CliDependencies> = {}): HarnessCli {
  const dependencies: CliDependencies = { ...defaultDependencies(), ...overrides };
  const program = new Command();
  let actionExitCode = EXIT_SUCCESS;
  let unknownCommand = false;
  program.name("harness").version("0.1.0").exitOverride();
  program.configureOutput({ writeOut: (message) => dependencies.output.write(message), writeErr: (message) => dependencies.output.write(message) });

  program
    .command("run <goal>")
    .requiredOption("--config <path>")
    .action(async (goal: string, options: { config: string }) => { actionExitCode = await runWithConfig(dependencies, options.config, async (config) => {
      await ensureCredential(config, dependencies);
      const secrets = await credentialSecrets(config, dependencies.credentials);
      const core = await dependencies.createCore(config);
      const result = await core.run(goal);
      writeJson(dependencies.output, result, secrets);
      return resultExitCode(result, await (await dependencies.createTraceStore(config)).read(result.runId));
    }); });

  program
    .command("demo <scenario>")
    .action(async (scenario: string) => { actionExitCode = await (async () => {
      if (!isDemoScenarioName(scenario)) {
        return usageError(dependencies.output, `Unknown demo scenario: ${scenario}`);
      }
      try {
        if (scenario === "approval-flow") {
          const result = await dependencies.runApprovalDemo("approve");
          writeJson(dependencies.output, result);
          return resultExitCode(result.runResult, result.traceEntries);
        }
        const result = await dependencies.runDemoScenario(scenario);
        writeJson(dependencies.output, result);
        return resultExitCode(result.runResult, result.traceEntries);
      } catch (error) {
        return failure(dependencies.output, error);
      }
    })(); });

  program
    .command("trace <runId>")
    .option("--config <path>", "configuration file", defaultConfigPath)
    .action(async (runId: string, options: { config: string }) => { actionExitCode = await runWithConfig(dependencies, options.config, async (config) => {
      writeJson(dependencies.output, await (await dependencies.createTraceStore(config)).read(runId));
      return EXIT_SUCCESS;
    }); });

  const config = program.command("config");
  config
    .command("validate")
    .requiredOption("--config <path>")
    .action(async (options: { config: string }) => { actionExitCode = await runWithConfig(dependencies, options.config, async () => {
      dependencies.output.write("Configuration is valid.");
      return EXIT_SUCCESS;
    }); });

  const provider = program.command("provider");
  provider
    .command("check")
    .requiredOption("--config <path>")
    .action(async (options: { config: string }) => { actionExitCode = await runWithConfig(dependencies, options.config, async (loaded) => {
      if (loaded.llm.provider === "scripted_mock") {
        dependencies.output.write("Scripted mock provider is ready.");
        return EXIT_SUCCESS;
      }
      const status = await dependencies.credentials.status(loaded.llm.credentialRef);
      dependencies.output.write(status.present ? "Provider credential is available." : "Provider credential is missing.");
      return status.present ? EXIT_SUCCESS : EXIT_FAILURE;
    }); });

  const credential = provider.command("credential");
  credential.command("set <ref>").action(async (ref: string) => { actionExitCode = await (async () => {
    try {
      const secret = await dependencies.prompt.hidden("Enter provider credential:");
      if (!secret) return failure(dependencies.output, new Error("Credential was not provided."));
      await dependencies.credentials.set(ref, secret);
      dependencies.output.write("Credential stored.");
      return EXIT_SUCCESS;
    } catch {
      return credentialFailure(dependencies.output);
    }
  })(); });
  credential.command("status <ref>").action(async (ref: string) => { actionExitCode = await (async () => {
    try {
      const status = await dependencies.credentials.status(ref);
      dependencies.output.write(status.present ? "Credential is available." : "Credential is missing.");
      return status.present ? EXIT_SUCCESS : EXIT_FAILURE;
    } catch {
      return credentialFailure(dependencies.output);
    }
  })(); });
  credential.command("clear <ref>").action(async (ref: string) => { actionExitCode = await (async () => {
    try {
      await dependencies.credentials.clear(ref);
      dependencies.output.write("Credential cleared.");
      return EXIT_SUCCESS;
    } catch {
      return credentialFailure(dependencies.output);
    }
  })(); });

  addApprovalCommand(program, "approve", "approvePendingAction", dependencies, (code) => { actionExitCode = code; });
  addApprovalCommand(program, "reject", "rejectPendingAction", dependencies, (code) => { actionExitCode = code; });

  return {
    async run(argv) {
      let exitCode = EXIT_SUCCESS;
      unknownCommand = false;
      program.on("command:*", () => { unknownCommand = true; });
      try {
        await program.parseAsync(["node", "harness", ...argv], { from: "node" });
        exitCode = unknownCommand ? EXIT_USAGE : actionExitCode;
      } catch (error) {
        if (error instanceof Error && "code" in error && ["commander.version", "commander.help", "commander.helpDisplayed"].includes((error as { code?: string }).code ?? "")) return EXIT_SUCCESS;
        if (error instanceof Error && "code" in error && (error as { code?: string }).code?.startsWith("commander.")) {
          return EXIT_USAGE;
        }
        return failure(dependencies.output, error);
      }
      return exitCode;
    },
  };
}

function addApprovalCommand(
  program: Command,
  name: "approve" | "reject",
  method: "approvePendingAction" | "rejectPendingAction",
  dependencies: CliDependencies,
  setExitCode: (code: number) => void,
): void {
  program.command(`${name} <runId> <approvalId>`).option("--config <path>", "configuration file", defaultConfigPath).action(
    async (runId: string, approvalId: string, options: { config: string }) => { setExitCode(await runWithConfig(dependencies, options.config, async (config) => {
      const result = await (await dependencies.createCore(config))[method](runId, approvalId);
      writeJson(dependencies.output, result, await credentialSecrets(config, dependencies.credentials));
      return resultExitCode(result, await (await dependencies.createTraceStore(config)).read(runId));
    })); },
  );
}

async function runWithConfig(dependencies: CliDependencies, configPath: string, action: (config: HarnessConfig) => Promise<number>): Promise<number> {
  let config: HarnessConfig;
  try {
    config = await dependencies.loadConfig(configPath);
  } catch (error) {
    return configurationError(dependencies.output, error);
  }
  return action(config);
}

function defaultDependencies(): CliDependencies {
  const credentials = new CredentialStore();
  return {
    loadConfig,
    createCore: (config) => createRealCore(config, credentials),
    createTraceStore: async (config) => new JsonTraceStore(config.trace.path, await credentialSecrets(config, credentials)),
    credentials,
    prompt: { hidden: hiddenPrompt },
    output: { write: (message) => process.stdout.write(`${message}\n`) },
    runDemoScenario,
    runApprovalDemo,
  };
}

async function ensureCredential(config: HarnessConfig, dependencies: CliDependencies): Promise<void> {
  if (config.llm.provider === "openai_compatible") {
    await ensureProviderCredential({ provider: config.llm.provider, credentialRef: config.llm.credentialRef, store: dependencies.credentials as CredentialStore, interactive: process.stdin.isTTY === true, prompt: dependencies.prompt, output: dependencies.output, setupCommand: `harness provider credential set ${config.llm.credentialRef}` });
  }
}

async function createRealCore(config: HarnessConfig, credentials: CliCredentials): Promise<HarnessCore> {
  const secrets = await credentialSecrets(config, credentials);
  const credential = secrets[0];
  const llm = config.llm.provider === "scripted_mock"
    ? new ScriptedMockLLM(JSON.parse(await readFile(config.llm.mockScriptPath, "utf8")) as ScriptedMockStep[])
    : new OpenAICompatibleProvider({ ...config.llm, credentials: { [config.llm.credentialRef]: credential }, transport: fetchTransport });
  return new HarnessCore({
    config, llm, tools: createToolRegistry(), governance: createGovernanceEngine({ workspaceRoot: config.workspaceRoot, requireApprovalCommands: config.approvalPolicy.requireApprovalCommands }),
    feedback: createFeedbackEngine({ noProgressThreshold: config.feedbackRetryPolicy.noProgressThreshold }), memory: new JsonMemoryStore(config.memory.path, secrets),
    trace: new JsonTraceStore(config.trace.path, secrets), approvals: new FileApprovalStore(config.workspaceRoot, secrets), snapshots: new FileRunSnapshotStore(config.workspaceRoot, secrets),
  });
}

async function credentialSecrets(config: HarnessConfig, credentials: CliCredentials): Promise<string[]> {
  if (config.llm.provider !== "openai_compatible") {
    return [];
  }
  const credential = await credentials.get(config.llm.credentialRef);
  return credential ? [credential] : [];
}

const fetchTransport: OpenAICompatibleTransport = async (request) => {
  const response = await fetch(request.url, { method: request.method, headers: request.headers, body: JSON.stringify(request.body), signal: request.signal });
  const text = await response.text();
  return { status: response.status, body: parseResponseBody(text) };
};

function parseResponseBody(text: string): unknown {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return { body: "[NON_JSON_RESPONSE]" };
  }
}

async function hiddenPrompt(message: string): Promise<string | undefined> {
  const readline = await import("node:readline/promises");
  const input = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  process.stdout.write(message);
  (input as unknown as { _writeToOutput: (value: string) => void })._writeToOutput = () => undefined;
  try { return await input.question(""); } finally { input.close(); process.stdout.write("\n"); }
}

function resultExitCode(result: RunResult, traceEntries: TraceEntry[]): number {
  if (traceEntries.some((entry) => entry.feedbackResult?.classification === "guardrail_blocked")) return EXIT_DANGEROUS_DENIED;
  if (result.stopReason === "waiting_for_approval") return EXIT_APPROVAL_REQUIRED;
  return result.status === "completed" ? EXIT_SUCCESS : EXIT_FAILURE;
}

function isDemoScenarioName(value: string): value is DemoScenarioName {
  return value === "guardrail-block" || value === "feedback-correction" || value === "no-progress" || value === "approval-flow";
}

function writeJson(output: CliOutput, value: unknown, secrets: readonly string[] = []): void { output.write(JSON.stringify(redactSecrets(value, secrets), null, 2)); }
function failure(output: CliOutput, error: unknown): number { output.write(`Error: ${error instanceof Error ? error.message : String(error)}`); return EXIT_FAILURE; }
function credentialFailure(output: CliOutput): number { output.write("Error: Credential operation failed."); return EXIT_FAILURE; }
function configurationError(output: CliOutput, error: unknown): number { output.write(`Configuration error: ${error instanceof Error ? error.message : String(error)}`); return EXIT_USAGE; }
function usageError(output: CliOutput, message: string): number { output.write(`Usage error: ${message}`); return EXIT_USAGE; }

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  createCli().run(process.argv.slice(2)).then((code) => { process.exitCode = code; });
}
