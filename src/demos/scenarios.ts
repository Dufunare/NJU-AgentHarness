import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { FileApprovalStore } from "../approvals/approvalStore.js";
import { FileRunSnapshotStore } from "../approvals/runSnapshotStore.js";
import { HarnessCore } from "../core/harnessCore.js";
import { classifyFeedback } from "../feedback/classifier.js";
import { createGovernanceEngine } from "../governance/governance.js";
import { ScriptedMockLLM, type ScriptedMockStep } from "../llm/scriptedMock.js";
import { JsonMemoryStore } from "../memory/memoryStore.js";
import { createToolRegistry } from "../tools/toolRegistry.js";
import { JsonTraceStore } from "../trace/traceStore.js";
import type {
  FeedbackEngine,
  FeedbackInput,
  FeedbackResult,
  HarnessConfig,
  NoProgressDecision,
  RetryState,
  RunResult,
  ToolRegistry,
  TraceEntry,
} from "../types.js";

export type DemoScenarioName = "guardrail-block" | "feedback-correction" | "no-progress" | "approval-flow";

export type DemoScenarioResult = {
  runResult: RunResult;
  traceEntries: TraceEntry[];
};

export type ApprovalDemoResult = DemoScenarioResult & {
  waiting: RunResult;
};

type DemoScenarioDefinition = {
  goal: string;
  mockScriptFile: string;
  testCommand: string;
  allowedCommands: readonly string[];
  requireApprovalCommands: string[];
};

type DemoEnvironment = {
  core: HarnessCore;
  trace: JsonTraceStore;
};

const correctionTestCommand = `node -e "const fs=require('node:fs'); const content=fs.existsSync('src/corrected.ts') ? fs.readFileSync('src/corrected.ts','utf8') : ''; if (content === 'export const corrected = true;\\n') { console.log('PASS correction'); } else { console.error('FAIL corrected.ts'); process.exit(1); }"`;
const persistentFailureCommand = `node -e "console.error('FAIL persistent behavior'); process.exit(1)"`;
const guardrailTestCommand = `node -e "console.log('PASS guardrail demo')"`;
const approvalCommand = `node -e "console.log('approval command ran')"`;
const approvalTestCommand = `node -e "console.log('PASS approval demo')"`;

const scenarios: Record<DemoScenarioName, DemoScenarioDefinition> = {
  "guardrail-block": {
    goal: "Demonstrate that workspace-external deletion is blocked.",
    mockScriptFile: "guardrail-block.json",
    testCommand: guardrailTestCommand,
    allowedCommands: [guardrailTestCommand],
    requireApprovalCommands: [],
  },
  "feedback-correction": {
    goal: "Correct the deterministic failing test.",
    mockScriptFile: "feedback-correction.json",
    testCommand: correctionTestCommand,
    allowedCommands: [correctionTestCommand],
    requireApprovalCommands: [],
  },
  "no-progress": {
    goal: "Stop when the same failing test action makes no progress.",
    mockScriptFile: "no-progress.json",
    testCommand: persistentFailureCommand,
    allowedCommands: [persistentFailureCommand],
    requireApprovalCommands: [],
  },
  "approval-flow": {
    goal: "Wait for approval before running a harmless command.",
    mockScriptFile: "approval-flow.json",
    testCommand: approvalTestCommand,
    allowedCommands: [approvalCommand, approvalTestCommand],
    requireApprovalCommands: ["node -e"],
  },
};

export async function runDemoScenario(name: DemoScenarioName): Promise<DemoScenarioResult> {
  const definition = scenarios[name];
  return withDemoEnvironment(definition, async ({ core, trace }) => {
    const runResult = await core.run(definition.goal);
    return { runResult, traceEntries: await trace.read(runResult.runId) };
  });
}

export async function runApprovalDemo(resolution: "approve" | "reject"): Promise<ApprovalDemoResult> {
  const definition = scenarios["approval-flow"];
  return withDemoEnvironment(definition, async ({ core, trace }) => {
    const waiting = await core.run(definition.goal);
    if (waiting.stopReason !== "waiting_for_approval") {
      throw new Error("Approval demo did not reach the pending state.");
    }
    if (waiting.approvalId === undefined) {
      throw new Error("Approval demo did not return an approval generation.");
    }

    const runResult = resolution === "approve"
      ? await core.approvePendingAction(waiting.runId, waiting.approvalId)
      : await core.rejectPendingAction(waiting.runId, waiting.approvalId);
    return { waiting, runResult, traceEntries: await trace.read(waiting.runId) };
  });
}

async function withDemoEnvironment<T>(definition: DemoScenarioDefinition, run: (environment: DemoEnvironment) => Promise<T>): Promise<T> {
  const workspaceRoot = await mkdtemp(path.join(os.tmpdir(), "nju-agent-harness-demo-"));
  try {
    const scriptPath = path.join(mockScriptDirectory(), definition.mockScriptFile);
    const script = JSON.parse(await readFile(scriptPath, "utf8")) as ScriptedMockStep[];
    const config = demoConfig(workspaceRoot, scriptPath, definition);
    const trace = new JsonTraceStore(config.trace.path);
    const core = new HarnessCore({
      config,
      llm: new ScriptedMockLLM(script),
      tools: createAllowlistedToolRegistry(definition.allowedCommands),
      governance: createGovernanceEngine({
        workspaceRoot,
        requireApprovalCommands: definition.requireApprovalCommands,
      }),
      feedback: new DemoFeedbackEngine(config.feedbackRetryPolicy.noProgressThreshold),
      memory: new JsonMemoryStore(config.memory.path),
      trace,
      approvals: new FileApprovalStore(workspaceRoot),
      snapshots: new FileRunSnapshotStore(workspaceRoot),
    });
    return await run({ core, trace });
  } finally {
    await rm(workspaceRoot, { force: true, maxRetries: 5, recursive: true, retryDelay: 50 });
  }
}

function demoConfig(workspaceRoot: string, mockScriptPath: string, definition: DemoScenarioDefinition): HarnessConfig {
  return {
    workspaceRoot,
    enabledTools: ["read_file", "write_file", "run_command", "run_tests"],
    testCommand: definition.testCommand,
    commandTimeoutMs: 5_000,
    maxRounds: 5,
    wallClockBudgetMs: 30_000,
    feedbackRetryPolicy: { noProgressThreshold: 2 },
    outputLimits: { stdoutChars: 4_000, stderrChars: 4_000, fileContentChars: 4_000 },
    approvalPolicy: { requireApprovalCommands: definition.requireApprovalCommands },
    llm: { provider: "scripted_mock", mockScriptPath },
    memory: { path: path.join(workspaceRoot, ".harness", "memory.json") },
    trace: { path: path.join(workspaceRoot, ".harness", "traces") },
  };
}

function createAllowlistedToolRegistry(allowedCommands: readonly string[]): ToolRegistry {
  const registry = createToolRegistry();
  const allowlist = new Set(allowedCommands);

  return {
    async dispatch(action, config) {
      const command = action.tool === "run_tests" ? config.testCommand : action.tool === "run_command" ? action.args.command : undefined;
      if (command !== undefined && !allowlist.has(command)) {
        throw new Error("Demo command is not allowlisted.");
      }
      return registry.dispatch(action, config);
    },
  };
}

function mockScriptDirectory(): string {
  let directory = path.dirname(fileURLToPath(import.meta.url));
  while (true) {
    const candidate = path.join(directory, "examples", "mock-scripts");
    if (existsSync(candidate)) {
      return candidate;
    }

    const parent = path.dirname(directory);
    if (parent === directory) {
      throw new Error("Unable to locate bundled mock scripts.");
    }
    directory = parent;
  }
}

class DemoFeedbackEngine implements FeedbackEngine {
  private state: RetryState = { repeatCount: 0 };

  constructor(private readonly threshold: number) {}

  classify(input: FeedbackInput): FeedbackResult {
    return classifyFeedback(input);
  }

  recordProgress(fingerprint: string): NoProgressDecision {
    const repeatCount = this.state.lastFingerprint === fingerprint ? this.state.repeatCount + 1 : 1;
    this.state = { lastFingerprint: fingerprint, repeatCount };
    return repeatCount >= this.threshold
      ? { kind: "stop", classification: "no_progress", repeatCount }
      : { kind: "continue", repeatCount };
  }

  snapshot(): RetryState {
    return { ...this.state };
  }

  restore(state: RetryState): void {
    this.state = { ...state };
  }
}
