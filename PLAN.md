# Coding Agent Harness V0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the course-deliverable AI4SE Coding Agent Harness V0: a minimal deterministic coding harness whose core contribution is feedback reinjection, retry, and no-progress termination.

**Architecture:** Implement one UI-agnostic `HarnessCore` and reuse it from CLI, WebUI, demos, and tests. Keep modules small: config, data model, action parsing, LLM providers, tools, governance, approval state, memory, trace, feedback, core loop, CLI, Web API/UI, packaging, and CI. `ScriptedMockLLM` is the deterministic baseline; the OpenAI-compatible provider is experimental and tested only through mock HTTP transport.

**Tech Stack:** Node.js 22 LTS, TypeScript strict mode, ESM with `NodeNext` module/moduleResolution and `.js` relative imports in emitted server code, Vitest, Zod, Commander, Fastify, Vite + React + TypeScript with `react-jsx`, `@types/react`, `@types/react-dom`, Open Design operational-tool guidance, `@yao-pkg/pkg` for the tested single-file Windows x64 executable, Linux x64 Docker, Render Docker Web Service mock-only deployment, GitHub Actions, and NJU GitLab CI.

## Global Constraints

- Do not implement MCP, Skill systems, multi-agent orchestration, parallel scheduling, read/write locking, vector memory, embedding retrieval, complex RAG, cross-project registries, full Agent OS behavior, or production-grade real provider management.
- All core tests, mechanism demos, and CI checks must pass without network access and without real LLM credentials.
- `ScriptedMockLLM` is the deterministic runtime baseline; its input assertions must prove feedback was reinjected before corrective actions are returned.
- Real-provider protocol conversion is tested through mock HTTP transport only.
- `GovernanceDecision.kind` is exactly `allow | deny | requires_approval`.
- Governance performs policy judgment and approval state transition only; it does not execute tools and does not depend on the LLM.
- Command timeout is represented by `ToolResult.status = "timeout"` and `FeedbackResult.classification = "timeout"`.
- Passing tests are feedback only; completion requires an explicit later `done` action.
- `invalid_action` is feedback and does not directly stop the run; repeated invalid actions stop through retry/no-progress policy.
- `run_tests` is an explicit agent tool action and executes only `config.testCommand`; the agent cannot override that command through arguments.
- `outputLimits.stdoutChars`, `outputLimits.stderrChars`, and `outputLimits.fileContentChars` bound tool results, traces, and feedback excerpts.
- Memory, trace, and pending approvals default to protected `.harness/` paths; agent-requested `write_file` cannot modify `.harness/`.
- Credentials are stored through `CredentialStore`; config stores only `credentialRef`, never raw keys.
- Public-demo mode registers no real providers, reads no credentials, exposes only predefined scenarios, accepts no user commands or project paths, uses disposable workspaces, and command execution is restricted by an explicit allowlist.
- Primary distribution is a tested single-file Windows x64 executable. Docker is an additional Linux runtime and Render deployment path built from source.
- Approval approve/reject APIs require both `runId` and public `approvalId`; CLI/Web layers must pass the generation token from `RunResult.approvalId` and must not inspect private approval-store files.
- Each independent `HarnessCore.run()` starts with fresh retry/no-progress state; approval resume restores the persisted pending run state.
- Every formal task must use TDD: failing test, observed failure, minimal implementation, passing verification, review, commit.

---

## Pre-Implementation Gate: Cold-Start Validation

This gate happens after SPEC/PLAN consistency review and before Task 1. It is not an implementation task.

- [ ] Give a fresh different-type non-primary agent only `SPEC.md`, `PLAN.md`, and the repository tree.
- [ ] Start it in a new session with no imported conversation history, memory, or oral explanation.
- [ ] Ask it to attempt 1-2 dependency-ready early tasks, recommended Task 1 and Task 2.
- [ ] Tell it to pause immediately when uncertain rather than guessing.
- [ ] Record every ambiguity, false start, or missing interface in `SPEC_PROCESS.md`.
- [ ] Record its code artifacts and whether the cold-start worktree is retained or discarded.
- [ ] Revise `SPEC.md` or `PLAN.md` if the cold-start result exposes a real ambiguity.
- [ ] Obtain human confirmation before formal Task 1 begins.

Expected evidence in `SPEC_PROCESS.md`:

```markdown
## YYYY-MM-DD - Cold-start Validation

- Agent context provided: SPEC.md, PLAN.md, repository tree.
- Tasks attempted:
- Ambiguities found:
- Code artifacts produced:
- Worktree retained or discarded:
- Revisions made:
- Human confirmation:
```

## Formal Implementation Protocol

For each formal task:

- [ ] Use a feature branch or one of these implementation worktrees when execution starts: `feature/core-loop`, `feature/governance`, `feature/feedback`, `feature/integration`, or `feature/delivery`.
- [ ] Use a fresh subagent for the task when using subagent-driven development.
- [ ] Write failing tests first and run the narrow failing command.
- [ ] Implement the minimum real behavior needed to pass the test.
- [ ] Run the narrow test, then the relevant regression command.
- [ ] Review SPEC compliance and code quality before commit.
- [ ] Fix critical review findings before moving on.
- [ ] Check off the task in `PLAN.md` and attach the commit hash.
- [ ] Record human modifications in `AGENT_LOG.md`.
- [ ] Maintain one PR per worktree; each PR description names the subagent used and any human modifications.

Do not create one worktree per task. Use the five worktrees above to keep related state together while still using fresh task agents.

## Dependency And Worktree Map

```text
Tasks 1-4:   feature/core-loop
Task 5:      feature/governance
Tasks 6-7:   feature/feedback
Tasks 8-9:   feature/integration
Tasks 10-17: feature/delivery
```

Task dependencies:

- Task 1 blocks all implementation tasks.
- Task 2 depends on Task 1.
- Task 3 depends on Tasks 1-2.
- Task 4 depends on Tasks 1-3.
- Task 5 depends on Tasks 1-4.
- Tasks 6 and 7 depend on Tasks 1-4 and may run in parallel with Task 5.
- Merge governance and feedback PRs before Task 8.
- After `feature/governance` and `feature/feedback` are merged, create `feature/integration` from latest `main` for Tasks 8-9.
- Task 8 depends on Tasks 5-7.
- Task 9 depends on Task 8.
- Tasks 10-11 depend on Task 3 and may run before Task 8 if interfaces are stable.
- Tasks 12-13 depend on Task 8.
- Tasks 14-17 depend on Tasks 9-13.

## File Structure

```text
package.json
package-lock.json
tsconfig.json
vitest.config.ts
harness.config.example.json
.env.example
src/types.ts
src/config/schema.ts
src/config/loadConfig.ts
src/llm/provider.ts
src/llm/actionParser.ts
src/llm/scriptedMock.ts
src/llm/openaiCompatible.ts
src/credentials/store.ts
src/credentials/osKeychain.ts
src/credentials/envStore.ts
src/tools/toolTypes.ts
src/tools/toolRegistry.ts
src/tools/fileTools.ts
src/tools/commandTools.ts
src/governance/pathPolicy.ts
src/governance/commandPolicy.ts
src/governance/governance.ts
src/approvals/approvalStore.ts
src/memory/memoryStore.ts
src/trace/redact.ts
src/trace/traceStore.ts
src/feedback/processSensor.ts
src/feedback/classifier.ts
src/feedback/fingerprint.ts
src/feedback/retryPolicy.ts
src/core/context.ts
src/core/harnessCore.ts
src/demos/scenarios.ts
src/cli/index.ts
src/web/server.ts
src/web/start.ts
src/web/app/
vite.config.ts
scripts/build-binary.mjs
Dockerfile
render.yaml
.github/workflows/ci.yml
.gitlab-ci.yml
docs/verification/ci.md
REFLECTION.md
```

## Core Interfaces

These names are shared across tasks and must not drift:

The block below is the final cross-task contract, not a list of symbols that Task 1 must place in `src/types.ts`. Task 1 owns shared type/interface declarations only. Each runtime symbol is implemented only in its owning task and module.

```ts
export type ToolName = "read_file" | "write_file" | "run_command" | "run_tests";

export type ContextMessage = {
  role: "system" | "memory" | "user" | "assistant" | "tool" | "feedback";
  content: string;
};

export type HarnessConfig = {
  workspaceRoot: string;
  enabledTools: ToolName[];
  testCommand: string;
  commandTimeoutMs: number;
  maxRounds: number;
  wallClockBudgetMs: number;
  feedbackRetryPolicy: { noProgressThreshold: number };
  outputLimits: { stdoutChars: number; stderrChars: number; fileContentChars: number };
  approvalPolicy: { requireApprovalCommands: string[] };
  llm:
    | { provider: "scripted_mock"; mockScriptPath: string }
    | { provider: "openai_compatible"; baseUrl: string; model: string; credentialRef: string; timeoutMs: number };
  memory: { path: string };
  trace: { path: string };
};

export type HarnessConfigInput = {
  workspaceRoot: string;
  enabledTools: ToolName[];
  testCommand: string;
  commandTimeoutMs: number;
  maxRounds: number;
  wallClockBudgetMs: number;
  feedbackRetryPolicy: { noProgressThreshold: number };
  outputLimits: { stdoutChars: number; stderrChars: number; fileContentChars: number };
  approvalPolicy: { requireApprovalCommands: string[] };
  llm:
    | { provider: "scripted_mock"; mockScriptPath: string }
    | { provider: "openai_compatible"; baseUrl: string; model: string; credentialRef: string; timeoutMs: number };
  memory?: { path?: string };
  trace?: { path?: string };
};

export type ToolArgs =
  | { tool: "read_file"; args: { path: string } }
  | { tool: "write_file"; args: { path: string; content: string } }
  | { tool: "run_command"; args: { command: string } }
  | { tool: "run_tests"; args: Record<string, never> };

export type LlmInput = {
  context: ContextMessage[];
  toolMenu: ToolName[];
};

export type LlmOutput = {
  message: string;
  action: unknown;
  raw: unknown;
};

export interface LLMProvider {
  next(input: LlmInput): Promise<LlmOutput>;
  snapshotState?(): unknown;
  restoreState?(state: unknown): void;
}

export type Action =
  | { type: "done"; summary: string }
  | ({ type: "call_tool" } & ToolArgs)
  | { type: "invalid"; reason: string; raw: unknown };

export type AgentDecision = {
  round: number;
  message: string;
  action: Action;
  raw: unknown;
};

// Task 3: src/llm/actionParser.ts
export function parseAgentResponse(output: LlmOutput, enabledTools: ToolName[], round: number): AgentDecision;

export type GovernanceDecision =
  | { kind: "allow"; reason: string }
  | { kind: "deny"; classification: "guardrail_blocked"; reason: string }
  | { kind: "requires_approval"; classification: "approval_required"; reason: string; approvalRequest: ApprovalRequestInput };

export type ApprovalRequestInput = {
  runId: string;
  action: Extract<Action, { type: "call_tool" }>;
  reason: string;
};

export type ApprovalRequest = ApprovalRequestInput & {
  approvalId: string;
};

export type RunState = {
  runId: string;
  round: number;
  elapsedMs: number;
  traceId: string;
};

export type ToolResult = {
  tool: ToolName;
  status: "success" | "failure" | "timeout";
  content?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  durationMs: number;
};

export type SensorReport = {
  status: "pass" | "failure" | "timeout";
  exitCode: number | null;
  failedTests: string[];
  errorSummary: string;
  stdoutExcerpt: string;
  stderrExcerpt: string;
};

export type FeedbackClassification =
  | "pass" | "test_failure" | "command_error" | "guardrail_blocked"
  | "approval_required" | "approval_rejected" | "timeout"
  | "invalid_action" | "no_progress" | "fatal_error";

export type FeedbackResult = {
  classification: FeedbackClassification;
  severity: "info" | "warning" | "error";
  summary: string;
  retryRecommendation: "continue" | "retry" | "stop" | "wait_for_approval";
  contextMessage: string;
  fingerprint: string;
};

export type FeedbackInput = {
  action: Action;
  toolResult?: ToolResult;
  governanceDecision?: GovernanceDecision;
  sensorReport?: SensorReport;
  terminal?: FeedbackTerminal;
};

export type FeedbackTerminal =
  | { kind: "no_progress" }
  | { kind: "approval_rejected" }
  | { kind: "fatal_error"; message: string };

export type NoProgressDecision =
  | { kind: "continue"; repeatCount: number }
  | { kind: "stop"; classification: "no_progress"; repeatCount: number };

export type RetryState = {
  lastFingerprint?: string;
  repeatCount: number;
};

export type RunStopReason =
  | "completed" | "waiting_for_approval" | "rejected" | "no_progress"
  | "max_rounds" | "wall_clock_budget_exceeded" | "fatal_error";

export type RunResult = {
  runId: string;
  status: "completed" | "stopped" | "waiting_for_approval" | "failed";
  stopReason: RunStopReason;
  rounds: number;
  traceId: string;
  finalMessage: string | undefined;
  summary: string;
  approvalId?: string;
};

export type PendingRunSnapshot = {
  runId: string;
  approvalId: string;
  goal: string;
  round: number;
  context: ContextMessage[];
  pendingAction: Extract<Action, { type: "call_tool" }>;
  elapsedMs: number;
  retryState: RetryState;
  traceId: string;
  providerConfigRef: string;
  runtimeConfigIdentity: RuntimeConfigIdentity;
  providerState?: unknown;
};

export type RuntimeConfigIdentity = {
  workspaceRoot: string;
  enabledTools: ToolName[];
  testCommand: string;
  commandTimeoutMs: number;
  maxRounds: number;
  wallClockBudgetMs: number;
  feedbackRetryPolicy: HarnessConfig["feedbackRetryPolicy"];
  outputLimits: HarnessConfig["outputLimits"];
  approvalPolicy: HarnessConfig["approvalPolicy"];
  memory: HarnessConfig["memory"];
  trace: HarnessConfig["trace"];
  llm:
    | { provider: "scripted_mock"; mockScriptPath: string }
    | { provider: "openai_compatible"; baseUrl: string; model: string; credentialRef: string; timeoutMs: number };
};

export type MemoryCheckpoint = {
  runId: string;
  traceId: string;
  stopReason: RunStopReason;
  summary: string;
};

export type TraceEntry = {
  round: number;
  decision?: AgentDecision;
  governanceDecision?: GovernanceDecision;
  toolResult?: ToolResult;
  feedbackResult?: FeedbackResult;
  approvalState?: "none" | "pending" | "approved" | "rejected";
  stopReason?: RunStopReason;
  timestamp: string;
};

export interface ToolRegistry {
  dispatch(action: Extract<Action, { type: "call_tool" }>, config: HarnessConfig): Promise<ToolResult>;
}

export interface GovernanceEngine {
  evaluate(action: Action, state: RunState): Promise<GovernanceDecision>;
}

export interface FeedbackEngine {
  classify(input: FeedbackInput): FeedbackResult;
  recordProgress(fingerprint: string): NoProgressDecision;
  snapshot(): RetryState;
  restore(state: RetryState): void;
}

export interface MemoryStore {
  loadContext(): Promise<ContextMessage[]>;
  appendCheckpoint(checkpoint: MemoryCheckpoint): Promise<void>;
}

export interface TraceStore {
  append(runId: string, entry: TraceEntry): Promise<void>;
  read(runId: string): Promise<TraceEntry[]>;
}

export interface ApprovalStore {
  saveApproval(request: ApprovalRequest): Promise<void>;
  loadApproval(runId: string): Promise<{ status: "pending" | "approved" | "rejected"; request: ApprovalRequest }>;
  markApproved(runId: string, approvalId: string): Promise<void>;
  markRejected(runId: string, approvalId: string): Promise<void>;
}

export interface RunSnapshotStore {
  save(snapshot: PendingRunSnapshot): Promise<void>;
  load(runId: string): Promise<PendingRunSnapshot>;
  acquireClaim(runId: string): Promise<void>;
  consume(runId: string, approvalId: string): Promise<PendingRunSnapshot>;
  releaseClaim(runId: string): Promise<void>;
  delete(runId: string): Promise<void>;
}

// Task 8: src/core/harnessCore.ts
export class HarnessCore {
  constructor(options: {
    config: HarnessConfig;
    llm: LLMProvider;
    tools: ToolRegistry;
    governance: GovernanceEngine;
    feedback: FeedbackEngine;
    memory: MemoryStore;
    trace: TraceStore;
    approvals: ApprovalStore;
    snapshots: RunSnapshotStore;
  });
  run(goal: string): Promise<RunResult>;
  approvePendingAction(runId: string, approvalId: string): Promise<RunResult>;
  rejectPendingAction(runId: string, approvalId: string): Promise<RunResult>;
}
```

## Task 1: Engineering Scaffold, Lockfile, and Shared Data Model

**Files:** create `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `src/types.ts`, `tests/types/types.test.ts`.

**Interfaces:** produces strict TypeScript project, `npm ci`, `npm run typecheck`, `npm test`, `npm run ci:offline`, and the shared types listed above.

- [x] Write `tests/types/types.test.ts` using production imports, `satisfies`, and `@ts-expect-error`; do not test union types by copying allowed values into hand-written arrays.
- [x] Include these type-contract checks:

```ts
import type { GovernanceDecision, RunResult, RunStopReason } from "../../src/types.js";

type GovernanceKind = GovernanceDecision["kind"];

// @ts-expect-error invalid_action is feedback, not a stop reason.
const invalidStop: RunStopReason = "invalid_action";

// @ts-expect-error timeout is a tool result, not a governance decision kind.
const invalidGovernance: GovernanceKind = "timeout";

const validResult = {
  runId: "run-1",
  status: "completed",
  stopReason: "completed",
  rounds: 1,
  traceId: "trace-1",
  finalMessage: "done",
  summary: "done"
} satisfies RunResult;
```

- [x] Run `npm test -- tests/types/types.test.ts`; expected failure before scaffold exists.
- [x] Run `npm install` once to create `package-lock.json`. Dependencies: `zod`, `commander`, `fastify`, `@fastify/static`, `dotenv`, `keytar`. Dev dependencies: `typescript`, `vitest`, `vite`, `@vitejs/plugin-react`, `react`, `react-dom`, `@types/node`, `@types/react`, `@types/react-dom`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`, `@yao-pkg/pkg`.
- [x] Configure `package.json` scripts exactly as `build:server`, `build:web`, `build`, `start:web`, `build:binary`, `typecheck`, `test`, and `ci:offline`.
- [x] Use this script contract in `package.json`:

```json
{
  "scripts": {
    "build:server": "tsc -p tsconfig.json",
    "build:web": "vite build",
    "build": "npm run build:server && npm run build:web",
    "start:web": "node dist/src/web/start.js",
    "build:binary": "node scripts/build-binary.mjs",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run",
    "ci:offline": "npm run typecheck && npm test"
  }
}
```

- [x] Configure `tsconfig.json` with `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `jsx: "react-jsx"`, strict mode, and `include: ["src/**/*.ts", "src/**/*.tsx", "tests/**/*.ts", "tests/**/*.tsx", "vitest.config.ts"]`. Use `.js` suffixes in relative TypeScript imports that emit to Node ESM.
- [x] Configure Vitest projects or per-file environment so WebUI tests run in `jsdom` and core/server tests run in Node.
- [x] Implement `src/types.ts` with shared types and interfaces only.
- [x] Do not provide executable implementations or throwing stubs for `parseAgentResponse` or `HarnessCore`; their runtime definitions belong to Task 3 and Task 8.
- [x] After scaffold green, demonstrate at least one genuine type-contract RED before completion by temporarily applying one invalid type change, confirming `npm run typecheck` fails because of `@ts-expect-error` or `satisfies`, then restoring the correct type and rerunning green.
- [x] Run `npm ci`, `npm run typecheck`, and `npm test -- tests/types/types.test.ts`; expected pass.
- [x] Commit: `chore: scaffold harness project`.


Task 1 completion commit: `7fb9eb996021e0d3ad416daf12f67f574a95bcdc`.
## Task 2: Config Loader, Defaults, and Output Limits

**Files:** create `src/config/schema.ts`, `src/config/loadConfig.ts`, `harness.config.example.json`, `tests/config/config.test.ts`.

**Interfaces:** `loadConfig(configPath: string): Promise<HarnessConfig>` normalizes paths relative to config file directory and rejects raw secrets.

- [x] Write tests for valid config including `testCommand` and `outputLimits`, relative path normalization, missing `testCommand`, invalid output limit, raw `apiKey`, and memory/trace paths outside workspace.
- [x] Write tests proving `memory` and `trace` may be omitted from `HarnessConfigInput` and default to `<canonicalWorkspace>/.harness/memory.json` and `<canonicalWorkspace>/.harness/traces`.
- [x] Write tests proving explicit relative `memory.path` and `trace.path` resolve relative to the config file directory and must still land inside the workspace.
- [x] Write tests proving every config object is strict and unknown fields are rejected.
- [x] Write tests proving sensitive keys are recursively rejected in nested objects before Zod parsing strips anything.
- [x] Sensitive-key tests must normalize each object key by lowercasing and removing `_`, `-`, and `.` characters; reject exact normalized keys `apikey`, `token`, `secret`, and `password`; do not reject substring-only keys such as `tokenLimit`.
- [x] Use `os.tmpdir()` and `path.join()` for all test paths, and remove temp directories in `afterEach` or `finally`.
- [x] Run `npm test -- tests/config/config.test.ts`; expected failure.
- [x] Implement Zod schema with required `testCommand`, `outputLimits.stdoutChars`, `outputLimits.stderrChars`, and `outputLimits.fileContentChars`.
- [x] Mark every Zod config object `.strict()` so unknown fields are rejected by policy.
- [x] Recursively scan the raw parsed JSON for sensitive key names before schema parsing using the exact normalization algorithm above.
- [x] Define `HarnessConfigInput` with optional `memory.path` and `trace.path`; define normalized `HarnessConfig` with required absolute `memory.path` and `trace.path`.
- [x] Resolve `workspaceRoot` relative to the config file directory.
- [x] Resolve explicit `llm.mockScriptPath`, `memory.path`, and `trace.path` relative to the config file directory.
- [x] If `memory` or `trace` is omitted, default to `<canonicalWorkspace>/.harness/memory.json` and `<canonicalWorkspace>/.harness/traces`.
- [x] Ensure explicit and default runtime paths are inside the workspace after normalization.
- [x] Use lexical normalization for non-existing config-owned paths in Task 2; full symlink escape and nearest-existing-parent canonicalization for tool paths belongs to Task 5 governance.
- [x] Update `harness.config.example.json` with:

```json
{
  "workspaceRoot": ".",
  "enabledTools": ["read_file", "write_file", "run_command", "run_tests"],
  "testCommand": "npm test",
  "commandTimeoutMs": 5000,
  "maxRounds": 8,
  "wallClockBudgetMs": 30000,
  "feedbackRetryPolicy": { "noProgressThreshold": 2 },
  "outputLimits": { "stdoutChars": 8000, "stderrChars": 8000, "fileContentChars": 16000 },
  "approvalPolicy": { "requireApprovalCommands": ["npm publish"] },
  "llm": { "provider": "scripted_mock", "mockScriptPath": "examples/mock-script.json" },
  "memory": { "path": ".harness/memory.json" },
  "trace": { "path": ".harness/traces" }
}
```

- [x] Run `npm test -- tests/config/config.test.ts` and `npm run typecheck`; expected pass.
- [x] Commit: `feat: add validated harness config`.


Task 2 completion commit: `def876b37cee1392ae256390f8588606594aa7cc`.
## Task 3: Action Parsing and ScriptedMockLLM

**Files:** create `src/llm/provider.ts`, `src/llm/actionParser.ts`, `src/llm/scriptedMock.ts`, `tests/llm/actionParser.test.ts`, `tests/llm/scriptedMock.test.ts`.

**Interfaces:** `LLMProvider.next(input): Promise<LlmOutput>`; `parseAgentResponse(output: LlmOutput, enabledTools: ToolName[], round: number): AgentDecision`; `ScriptedMockLLM.next(input): Promise<LlmOutput>`.

- [x] Write parser tests for `done`, valid tool call, unknown tool, disabled tool, invalid JSON, missing fields, invalid args, and `run_tests` with extra `command`. Invalid responses must return nested `AgentDecision.action.type = "invalid"` rather than throwing.
- [x] Write mock tests where a second script step only returns after `feedbackClassification: "test_failure"` and `contextContains: "TEST_FAILURE"` are present.
- [x] Write a mock/parser integration test proving `ScriptedMockLLM.next()` returns raw `LlmOutput`.
- [x] In the same test, pass that output to `parseAgentResponse()` and assert the parsed nested decision shape.
- [x] Run `npm test -- tests/llm`; expected failure.
- [x] Implement Zod action schemas and redaction-ready raw capture.
- [x] Define strict tool argument schemas: `read_file { path }`, `write_file { path, content }`, `run_command { command }`, and `run_tests {}`.
- [x] Implement `ScriptedMockLLM` input assertions: `feedbackClassification`, `contextContains`, `lastTool`, and `lastStopReason`.
- [x] Run `npm test -- tests/llm` and `npm run typecheck`; expected pass.
- [x] Commit: `feat: add deterministic llm contracts`.


Task 3 completion commit: `2b7ea07027eb32eda41b09d9ab9e4e0e9ae52190`.
## Task 4: Tool Registry, File Tools, Command Tools, and run_tests

**Files:** create `src/tools/toolTypes.ts`, `src/tools/toolRegistry.ts`, `src/tools/fileTools.ts`, `src/tools/commandTools.ts`, `tests/tools/tools.test.ts`.

**Interfaces:** `ToolRegistry.dispatch(action: Extract<Action, { type: "call_tool" }>, config: HarnessConfig): Promise<ToolResult>`; registered tools are `read_file`, `write_file`, `run_command`, `run_tests`.

- [x] Write parser-level tests proving disabled tools, unknown tools, and `run_tests` extra arguments become nested `Action.type = "invalid"`.
- [x] Write registry tests proving only validated `call_tool` actions reach dispatch.
- [x] Write tool tests proving `read_file` and `write_file` respect `outputLimits.fileContentChars`, process stdout/stderr are truncated with `[TRUNCATED]`, command timeout returns status `timeout`, and `run_tests` executes `config.testCommand`.
- [x] Run `npm test -- tests/tools/tools.test.ts`; expected failure.
- [x] Implement a real `Map<ToolName, ToolHandler>` registry that filters by `enabledTools`.
- [x] Implement `read_file`, `write_file`, `run_command`, and `run_tests` as distinct handlers; `run_tests` may share process execution helper code but must return `tool: "run_tests"`.
- [x] Run `npm test -- tests/tools/tools.test.ts`; expected pass.
- [x] Commit: `feat: add tool registry and core tools`.


Task 4 completion commit: `bee1a72c87986e071a31fb15ddd44161426b69c1`.

Task 4 external review fix commit: `4658247a6dafae9a794f545e1ddd89d01131cfe3`. Fixes cover total-length truncation, strict registry action validation with shared action schemas, POSIX process-tree timeout handling, and Task 2 symlink workspace/runtime path behavior.
## Task 5: Workspace Boundary, Dangerous Commands, and Approval State

**Files:** create `src/governance/pathPolicy.ts`, `src/governance/commandPolicy.ts`, `src/governance/governance.ts`, `src/approvals/approvalStore.ts`, `src/approvals/runSnapshotStore.ts`, `tests/governance/governance.test.ts`, `tests/approvals/runSnapshotStore.test.ts`.

**Interfaces:** `GovernanceEngine.evaluate(action, state): Promise<GovernanceDecision>`; `ApprovalStore` persists approval status by `runId`; `RunSnapshotStore.save/load/acquireClaim/consume/releaseClaim/delete` persists and resumes `PendingRunSnapshot`.

- [x] Write tests for `foo/../.harness/memory.json` protected-path denial, symlink escape denial, command allow, dangerous command denial, approval-required command, approve resume state, and reject state.
- [x] Run `npm test -- tests/governance/governance.test.ts tests/approvals/runSnapshotStore.test.ts`; expected failure.
- [x] Implement canonical path checks: use realpath for existing paths; for new writes, realpath the nearest existing parent and append the entire unresolved path suffix; require final canonical path inside canonical workspace.
- [x] Deny agent writes to protected `.harness/` runtime paths.
- [x] Implement command classifier for workspace-external recursive deletion, privilege escalation, credential print/export, network publishing/deployment commands, and approval-policy matches.
- [x] Persist pending approvals under `.harness/approvals/`.
- [x] Persist resumable run snapshots under `.harness/runs/<run-id>.json`.
- [x] Run `npm test -- tests/governance/governance.test.ts tests/approvals/runSnapshotStore.test.ts`; expected pass.
- [x] Commit: `feat: add governance and approval state`.

Task 5 completion commit: `98ed65dc52827fa75fc0e26d00d459e22990dfc7`.

Task 5 review fix commit: `563cc1c316f6a2cfcd109686376fb4590f5b6a55`. Fixes cover relative workspace-external recursive deletion, multi-target recursive deletion, and bare `env`/`printenv` credential-exposure command denial.

Task 5 external branch review fix commit: `1a999e67dbc0f859f53472b4c6af3d75c69215d5`. Fixes cover quoted recursive deletion parsing with fail-closed behavior, Windows x64 recursive deletion forms, token-sequence approval policy matching, provider-prefixed credential output denial, and CMD option handling for allowed in-workspace recursive deletion.

## Task 6: Memory, Trace, and Redaction

**Files:** create `src/memory/memoryStore.ts`, `src/trace/redact.ts`, `src/trace/traceStore.ts`, `tests/memory/memory.test.ts`, `tests/trace/trace.test.ts`.

**Interfaces:** `MemoryStore.loadContext(): Promise<ContextMessage[]>`; `TraceStore.append(runId, entry): Promise<void>`; `TraceStore.read(runId): Promise<TraceEntry[]>`; `redactSecrets(value, secrets): unknown`.

- [x] Write tests for missing memory initialization, invalid memory JSON pre-loop failure, fixed context injection order, checkpoint write, incremental trace persistence, fatal trace persistence, and redaction of `AgentDecision.raw`, secret fields, and configured secret values.
- [x] Run `npm test -- tests/memory tests/trace`; expected failure.
- [x] Implement JSON memory with `project_notes` before `checkpoints` in context.
- [x] Implement append-only trace entries persisted on each state change, not only at run end.
- [x] Ensure trace and memory paths default to protected `.harness/` paths.
- [x] Run `npm test -- tests/memory tests/trace`; expected pass.
- [x] Commit: `feat: add memory and trace stores`.

Task 6 completion commit: `eb8bf033db9ffb993c137818e196c14c74e193f0`.

Task 6 review fix commit: `c2f0615569371b260b6907430e658dc07c0af300`. Fixes cover serialized trace appends and safe trace run id handling.

## Task 7: Deterministic Feedback, Sensor Report, Retry, and No-Progress

**Files:** create `src/feedback/processSensor.ts`, `src/feedback/classifier.ts`, `src/feedback/fingerprint.ts`, `src/feedback/retryPolicy.ts`, `tests/feedback/feedback.test.ts`.

**Interfaces:** `buildSensorReport(toolResult, outputLimits): SensorReport`; `classifyFeedback(input): FeedbackResult`; `NoProgressTracker.record(fingerprint): boolean`.

- [x] Write tests for pass, test failure, command error, timeout, guardrail blocked, approval required, approval rejected, invalid action, stable failure summary, stable truncation, and no-progress after threshold.
- [x] Write a fingerprint test proving timestamp, run id, duration, trace id, and temp absolute paths do not change the fingerprint.
- [x] Run `npm test -- tests/feedback/feedback.test.ts`; expected failure.
- [x] Implement `ProcessResultSensor` for `run_tests` and command results with failed-test extraction from common output patterns and bounded excerpts.
- [x] Implement fixed severity mapping and feedback context messages containing stable classification tokens such as `TEST_FAILURE`, `TIMEOUT`, and `NO_PROGRESS`.
- [x] Implement no-progress using normalized action + normalized tool result + stable failure summary.
- [x] Ensure no-progress writes a final `FeedbackResult` classification and trace entry when used by core.
- [x] Run `npm test -- tests/feedback/feedback.test.ts`; expected pass.
- [x] Commit: `feat: add deterministic feedback loop`.

Task 7 completion commit: `d7dfed052032dc183b06205f413f96d567c8bedd`.

Task 7 review fix commit: `e1b286c934915e601c2b87fa75222d90ff54e913`. Fixes cover timestamp text normalization, Jest failed-test extraction, and omitted exit-code summaries.

Feedback branch final review fix commit: `c68d4ec4e4c14b1ecb406c4b74add720fa42f55f`. Fixes cover invalid-action retry recommendation, fingerprint over-normalization, and memory checkpoint append serialization.

## Task 8: HarnessCore Complete Loop

**Files:** create `src/core/context.ts`, `src/core/harnessCore.ts`, `tests/core/harnessCore.test.ts`.

**Interfaces:** `new HarnessCore({ config, llm, tools, governance, feedback, memory, trace, approvals, snapshots })`; `run`, `approvePendingAction(runId, approvalId)`, `rejectPendingAction(runId, approvalId)`.

- [x] Write integration tests for config -> memory -> context -> LLM -> LlmOutput -> parse action -> maxRounds -> governance -> tool registry -> ToolResult -> feedback -> trace -> feedback reinjection -> next/stop.
- [x] Include tests proving pass does not complete until later `done`, invalid action is reinjected as feedback, dangerous actions do not reach tools, approval resumes same run, rejection records feedback, and fatal errors still create trace.
- [x] Add cross-process approval recovery test: first `HarnessCore` reaches pending, discard that instance, create a new `HarnessCore`, load `.harness/runs/<run-id>.json`, approve with the public `approvalId`, and verify same run id, round count, trace id, provider cursor, and retry state continue.
- [x] Run `npm test -- tests/core/harnessCore.test.ts`; expected failure.
- [x] Implement deterministic context order: system rules, config summary, memory, goal, prior observations.
- [x] Implement run guards for max rounds and wall-clock budget in core, not governance.
- [x] On approval pending, save both approval state and `PendingRunSnapshot` with `approvalId`, runtime config identity, retry state, elapsed budget, and provider state.
- [x] On approve/reject, require `(runId, approvalId)`, acquire an exclusive claim, validate the approval record, load the snapshot, validate snapshot generation, validate runtime config identity, restore provider/retry state, consume the matching snapshot, and then continue or reject.
- [x] Preserve snapshots and pending approval state for request-level errors before consume, including stale generation, runtime mismatch, approval-store validation failure, and provider restore failure.
- [x] Treat duplicate/stale approval requests as request-level failures that do not write `fatal_error` into the authoritative run trace.
- [x] Treat duplicate approve/reject after terminal approval or rejection as request-level `approval_not_pending` failures; do not append `fatal_error`, execute tools again, or return a random new trace id.
- [x] Treat pending approval with a missing snapshot as request-level `approval_snapshot_unavailable`; preserve pending approval state and do not append `fatal_error`.
- [x] Validate runtime identity fields for feedback retry policy, canonical memory path, canonical trace path, and OpenAI-compatible `credentialRef` before consuming a snapshot.
- [x] On approve, execute the pending action at most once, preserve elapsed budget and retry state, and delete the consumed snapshot before dispatch.
- [x] Implement stop reasons exactly from `RunStopReason`.
- [x] Return full `RunResult` with `runId`, `status`, `stopReason`, `rounds`, `traceId`, `finalMessage`, `summary`, and optional `approvalId`.
- [x] Run `npm test -- tests/core/harnessCore.test.ts`; expected pass.
- [x] Commit: `feat: add harness core loop`.

Task 8 completion commit: `728ea216b64d5ba317caa7ce338862991bfc3b83`.

Task 8 review fix commit: `5ea4415d55c0769b8088fc3bb87ed17bfbdd0656`. Fixes cover centralized terminal feedback through `FeedbackEngine`, consistent `RunResult.finalMessage`, exact retry-state restoration, elapsed-budget continuity, and deterministic wall-clock guard coverage.

## Task 9: Mock Mechanism Demos and E2E Acceptance

**Files:** create `src/demos/scenarios.ts`, `tests/acceptance/mechanisms.test.ts`, `examples/mock-scripts/*.json`.

**Interfaces:** `runDemoScenario(name): Promise<{ runResult: RunResult; traceEntries: TraceEntry[] }>` for one-shot scenarios; `startDemoSession(name)` for managed approval-flow lifecycle with `start`, `readTrace`, `approve`, `reject`, and `dispose`.

- [x] Write acceptance tests that inspect behavior, not demo-name strings: guardrail action has no tool result, feedback correction contains failing test feedback before corrective write, no-progress stops with `no_progress`, and approval flow reaches `waiting_for_approval` then resumes or rejects the same pending run through a managed session.
- [x] Run `npm test -- tests/acceptance/mechanisms.test.ts`; expected failure.
- [x] Implement predefined demo scenarios using `ScriptedMockLLM` and disposable workspaces.
- [x] Ensure all demos run offline and make no real provider calls.
- [x] Run `npm test -- tests/acceptance/mechanisms.test.ts`; expected pass.
- [x] Commit: `test: add deterministic mechanism demos`.

Task 9 completion commit: `e53ca8e4dd894d41c2baac50a2ff95defef5de81`.

Task 9 review fix commit: `6db286c0645a8981f61af542251867be5a4c5b40`. Fixes cover module-anchored mock script resolution with an external-CWD regression test.

Integration final review fix commit: `8ac71bcf01dbafd0c0104d412f74c3b626081412`. Fixes cover ScriptedMockLLM provider-state persistence across approval recovery, exclusive snapshot claims, replacement snapshot preservation, and repeated governance-denial no-progress termination.

Integration targeted re-review fix commit: `73a1f16213a223b3a4b1507082d9a198e08effe0`. Fixes cover approval-generation binding so stale approval retries cannot execute later pending actions.

PR #4 external review fix commit: `e9e752dd6adeef782c0af3d0c4df8dc2542e9e6e`. Fixes cover per-run feedback retry-state isolation, production `createFeedbackEngine`, canonical runtime config identity validation before approval resume, workspace-root-relative mock script identity resolution for direct Core composition, separated claim/load/validate/consume lifecycle, request-level stale/conflict/consume-failure approval errors without fatal trace pollution, approval status persistence after consume without duplicate fatal terminal trace, managed resumable approval demo sessions, public `(runId, approvalId)` approval API contract, and single terminal trace emission for approved no-progress stops. V0 tradeoff: a hard process crash after snapshot consume and before or during approved-action dispatch is not automatically recovered in order to preserve at-most-once semantics.

PR #4 terminal approval/runtime identity review fix commit: `43257b595607db3425ae5da641511712d86dbd7b`. Fixes cover duplicate approve/reject after terminal approval or rejection as `approval_not_pending` request-level errors, pending approval with missing snapshot as `approval_snapshot_unavailable`, no fatal trace pollution or duplicate tool execution for those request errors, and runtime identity coverage for `feedbackRetryPolicy`, canonical `memory.path`, canonical `trace.path`, and OpenAI-compatible `credentialRef`.

PR #4 docs-only crash tradeoff clarification commit: `a3312aeaa432ad2150dfe0c00b1d969f4ab66488`. The current file-claim design releases claims for ordinary exceptions and request-level errors through the catch path, but hard process termination after exclusive claim acquisition is not automatically recovered in V0. If the hard crash occurs before snapshot consume, the snapshot and pending approval remain stored but the leftover claim may require explicit operator cleanup before retry. If it occurs after snapshot consume and before or during approved-action dispatch, V0 does not automatically replay the action in order to preserve at-most-once semantics. Claim leases, TTL, PID checks, and automatic stale-claim recovery remain out of scope for V0.

## Task 10: Experimental OpenAI-Compatible Provider

**Files:** create `src/llm/openaiCompatible.ts`, `tests/provider/openaiCompatible.test.ts`.

**Interfaces:** `new OpenAICompatibleProvider({ baseUrl, model, credentialRef, timeoutMs, credentials, transport }): LLMProvider`; returns `LlmOutput`, not `AgentDecision`.

- [x] Write success test: mock HTTP transport receives one non-streaming request and provider returns `LlmOutput` with `message`, raw `action`, and `raw`.
- [x] Write HTTP non-2xx test: transport returns 500 and provider throws normalized provider error without leaking credential.
- [x] Write transport-error test: transport rejects and provider returns normalized error type.
- [x] Write timeout test: fake clock or timeout transport produces fixed timeout error.
- [x] Write empty-response test: missing message/action becomes normalized provider error.
- [x] Write invalid-action JSON test: provider still returns raw `LlmOutput`; `parseAgentResponse()` later creates nested `invalid_action`.
- [x] Run `npm test -- tests/provider/openaiCompatible.test.ts`; expected failure.
- [x] Implement single-turn non-streaming request conversion.
- [x] Implement response conversion to `LlmOutput`.
- [x] Implement fixed timeout and basic error normalization.
- [x] Run `npm test -- tests/provider/openaiCompatible.test.ts` and `npm run typecheck`; expected pass.
- [x] Commit: `feat: add experimental openai provider`.

Task 10 completion commit: `dc6e53e67a9eee323bab4b02e73d87b2317192e3`.

Task 10 review fix commit: `ad09b8bc21b4a233054344e50be218cee502b98e`. Fixes cover credential-bearing HTTP and transport failure tests, deterministic fake-timer timeout coverage, missing-message response coverage, and normalization of provider-shaped transport errors without secret leakage.

## Task 11: CredentialStore and First-Run Credential Flow

**Files:** create `src/credentials/store.ts`, `src/credentials/osKeychain.ts`, `src/credentials/envStore.ts`, `.env.example`, modify `.gitignore`, `tests/credentials/credentials.test.ts`.

**Interfaces:** `CredentialStore.set(ref, secret)`, `CredentialStore.get(ref)`, `CredentialStore.status(ref)`, `CredentialStore.clear(ref)`; OS keychain adapter is lazy-loaded.

- [x] Write OS keychain contract test using a test double for set/status/get/clear.
- [x] Write lazy-load test proving mock-only commands do not import or initialize the native keychain adapter.
- [x] Write environment fallback test for `OPENAI_API_KEY`-style source.
- [x] Write `.env` fallback test that emits plaintext risk warning and reports only present/missing status.
- [x] Write first-run test: interactive missing credential prompts hidden input and stores through `CredentialStore`.
- [x] Write non-interactive missing credential test: fails before LLM call and prints setup command without echoing a secret.
- [x] Run `npm test -- tests/credentials/credentials.test.ts`; expected failure.
- [x] Implement credential resolution order: OS keychain, environment or `.env`, missing.
- [x] Add `.env` to `.gitignore` and `.env.example` with variable names only.
- [x] Run `npm test -- tests/credentials/credentials.test.ts`; expected pass.
- [x] Commit: `feat: add credential store`.

Task 11 completion commit: `4be2d88cf497987db5ef5994128285a8a2d4f8e5`.

Task 11 review fix commit: `d94d82dc8636ec4ca419d92e5e3677673db650a1`. Fixes cover environment and `.env` fallback when keychain load/read fails, default native-module lazy-load coverage, and present/missing-only public credential status.

## Task 12: Functional CLI

**Files:** create `src/cli/index.ts`, `tests/cli/cli.test.ts`, modify `package.json`.

**Interfaces:** commands `harness run --config <path> "<goal>"`, `harness demo <scenario>`, `harness trace <run-id>`, `harness config validate --config <path>`, `harness provider check --config <path>`, `harness provider credential set/status/clear <ref>`, `harness approve <run-id> <approval-id>`, `harness reject <run-id> <approval-id>`.

- [x] Write CLI tests using fakes to verify each command calls the correct core/provider/credential interface and returns stable exit codes `0`, `1`, `2`, `3`, and `4`.
- [x] Include approval CLI contract tests proving `approve` and `reject` pass the public `approvalId` generation token to `HarnessCore` and do not inspect private approval-store files.
- [x] Include demo CLI tests that assert returned `RunResult` and trace summaries, not fixed dummy strings.
- [x] Run `npm test -- tests/cli/cli.test.ts`; expected failure.
- [x] Implement Commander commands wired to real modules.
- [x] Ensure `provider credential set` uses hidden input and never echoes the secret.
- [x] Ensure `trace` reads persisted trace by run id.
- [x] Add `--version` command and smoke behavior needed by Windows binary CI.
- [x] Run `npm test -- tests/cli/cli.test.ts` and `npm run build:server`; expected pass.
- [x] Commit: `feat: add functional cli`.

Task 12 completion commit: `b3f8f9b083b6c4767199f2a317ef46ab292c0a6b`.

Task 12 review fix commits: `ff6bcef63e6c06838a31aba48b6bba608d45b809`, `340b1aff2766e6f3d03b9e46c1a6e149b8f52b5d`. Fixes cover unknown-command exit code 2, secret-safe credential command errors, help exit semantics, credential status/clear/provider-check/hidden-prompt coverage, and preserving real command failures when `--help` is a positional argument after `--`.

## Task 13: Fastify Web API

**Files:** create `src/web/server.ts`, `src/web/start.ts`, `tests/web/server.test.ts`, `tests/web/publicMode.test.ts`.

**Interfaces:** `createServer(options): FastifyInstance`; endpoints `GET /api/scenarios`, `POST /api/run-demo`, `GET /api/run/:id`, `POST /api/run/:id/approve` with `approvalId` in the request body, `POST /api/run/:id/reject` with `approvalId` in the request body, `GET /healthz`.

- [x] Write `/healthz` test expecting status 200 and no credential/provider initialization.
- [x] Write scenarios endpoint test expecting only predefined scenario ids.
- [x] Write run-demo endpoint test expecting `{ runResult, traceEntries }` from shared demo/core path.
- [x] Write run lookup test expecting trace lookup by `runId`.
- [x] Write approve/reject endpoint tests expecting calls to `approvePendingAction(runId, approvalId)` and `rejectPendingAction(runId, approvalId)`.
- [x] Write public-mode tests proving arbitrary scenario ids, user commands, project paths, mock scripts, uploads, and real provider config are rejected.
- [x] Run `npm test -- tests/web/server.test.ts tests/web/publicMode.test.ts`; expected failure.
- [x] Implement `createServer()` with dependency injection for demo/core services.
- [x] Implement `src/web/start.ts` to listen on `process.env.PORT ?? 3000`.
- [x] Serve static WebUI files from `dist/web` when present.
- [x] Run `npm test -- tests/web/server.test.ts tests/web/publicMode.test.ts` and `npm run build:server`; expected pass.
- [x] Commit: `feat: add web api`.

Task 13 completion commits: `1d4854fab5cccd012814a9ea3917be5f93748178`, `1c962b5`.

Task 13 review fix commit: `5634b606f837e5990dd42773ef3dbf42d1fc2641`. Fixes cover structured `ApprovalRequestError` HTTP mapping for approve/reject and removal of an accidentally tracked `.superpowers/sdd/` scratch artifact.

## Task 14: React WebUI

**Files:** create `vite.config.ts`, `src/web/app/index.html`, `src/web/app/main.tsx`, `src/web/app/App.tsx`, `tests/web/webui.test.ts`.

**Interfaces:** WebUI calls the Fastify API only; it has no direct provider, filesystem, or tool logic.

- [x] Write React Testing Library UI test for scenario select, Run button, status region, trace list, feedback classification display, stop reason display, and approve/reject controls when pending.
- [x] Run `npm test -- tests/web/webui.test.ts`; expected failure.
- [x] Create `vite.config.ts` with React plugin, `root: "src/web/app"`, and `build.outDir: "../../../dist/web"`.
- [x] Create `src/web/app/index.html` with a single `root` element.
- [x] Create `main.tsx` using React `createRoot`.
- [x] Create `App.tsx` with one operational screen: scenario select, Run, current status, per-round decision/action, governance result, tool result, feedback classification, stop reason, and pending approve/reject controls.
- [x] Keep styling restrained and inspectable; do not add router, account flow, editor, project management, or independent business logic.
- [x] Run `npm test -- tests/web/webui.test.ts` and `npm run build:web`; expected pass.
- [x] Commit: `feat: add webui screen`.

Task 14 completion commit: `3cca93e32bca75d39ced4edb8fd4a7f3101a0936`.

Task 14 review fix commit: `fdace666c7f9522288a44a6a17e244f0e03fa214`. Fixes cover disabling approve/reject controls while either approval request is in flight and RTL coverage for approve/reject API calls with public `approvalId` plus refreshed status/trace.

## Task 15: Windows Single-File Binary

**Files:** create `scripts/build-binary.mjs`, modify `package.json`, `tests/packaging/binary.test.ts`.

**Interfaces:** `npm run build:binary` creates `artifacts/nju-agent-harness-win-x64.exe`.

- [x] Write packaging test requiring `@yao-pkg/pkg`, `node22-win-x64`, and output path `artifacts/nju-agent-harness-win-x64.exe`.
- [x] Write test requiring package config or build script to include keytar `.node` native asset handling.
- [x] Write test proving binary smoke commands are listed for Windows CI: `--version`, `config validate`, `demo guardrail-block`, `provider credential status`, and test credential set/status/clear.
- [x] Run `npm test -- tests/packaging/binary.test.ts`; expected failure.
- [x] Implement `scripts/build-binary.mjs` with `@yao-pkg/pkg`.
- [x] Configure keytar/native addon asset handling for the package tool.
- [x] Ensure mock-only commands do not eagerly load keytar.
- [x] Add implementation-note requirement: if keytar cannot work inside the single-file artifact, record the failure and replace it with a Windows Credential Manager adapter.
- [x] Run `npm test -- tests/packaging/binary.test.ts`; expected pass.
- [x] Commit: `chore: add windows binary packaging`.

Task 15 completion commit: `066c1890e69c80dbac938f443a1729b1e2af1cc1`.

Task 15 review fix commit: `e2a5347a64a45e1afd2dbc21449fd66d31e3c8bb`. Fixes keytar native-addon packaging coverage so the test parses real `package.json` `pkg.assets` instead of matching build-script comments.

## Task 16: Docker and Render Public Demo Path

**Files:** create `Dockerfile`, `render.yaml`, `tests/packaging/docker.test.ts`, modify `README.md`.

**Interfaces:** Docker image builds from source and starts Web service on `$PORT`; Render uses mock-only mode.

- [x] Write Dockerfile test requiring `npm ci`, `npm run build`, `MOCK_ONLY=true`, `EXPOSE 3000`, and a Web service command, not a one-shot CLI demo.
- [x] Write Render config test requiring Docker web service and `MOCK_ONLY=true`.
- [x] Write smoke script test requiring docker build, docker run with `PORT`, `/healthz` 200, and predefined demo API call.
- [x] Run `npm test -- tests/packaging/docker.test.ts`; expected failure.
- [x] Implement Dockerfile using Node 22 Linux x64 image.
- [x] Implement `render.yaml` for a single-instance mock-only Web service.
- [x] Document Render deployment steps and the final README URL replacement requirement.
- [x] Run `npm test -- tests/packaging/docker.test.ts`; expected pass.
- [x] Commit: `chore: add docker render path`.

Task 16 commit: `9e4a5be73de15c42329730bfede6dcca98810905`. Adds Docker source build, Render mock-only service config, deterministic packaging tests, smoke script, and README deployment instructions.

Task 16 review fix commit: `bb73fc4fed7a70be96c5c693e67b536b264d2ec9`. Adds restrictive `.dockerignore` coverage for host dependencies, local secrets, runtime state, trace/build/artifact output, VCS metadata, and local tooling caches; hardens `scripts/docker-smoke.sh` with bounded `/healthz` readiness and exact HTTP 200 verification.

Task 16 review: clean after scoped re-review. Remaining non-blocking note: `.dockerignore` can later expand uncommon credential bundle extensions, but current V0 secret/runtime/build exclusion requirements are met.

## Task 17: Dual CI, README, Evidence, and Final Delivery Gate

**Files:** create `.github/workflows/ci.yml`, `.gitlab-ci.yml`, `docs/verification/ci.md`, `REFLECTION.md`, `tests/ci/ci.test.ts`, `tests/docs/readme.test.ts`; modify `README.md`, `AGENT_LOG.md`, `SPEC_PROCESS.md`, `package.json`.

**Interfaces:** GitHub Actions, NJU GitLab CI with `unit-test`, final delivery evidence doc, README delivery sections, and student reflection skeleton.

- [x] Write CI tests requiring GitHub Actions to run `npm ci`, `npm run ci:offline`, deterministic demos, Windows binary smoke commands, binary artifact upload, and Docker build.
- [x] Write CI tests requiring `.gitlab-ci.yml` to contain job `unit-test` and call the same `npm run ci:offline` script.
- [x] Write README tests for project summary, installation, running, WebUI, distribution, directory structure, security boundaries, deployment URL, third-party dependencies/licenses, unsigned binary warning, and CI evidence links.
- [x] Write delivery-doc tests requiring `docs/verification/ci.md` fields for GitHub Actions URL, NJU GitLab pipeline URL or screenshot reference, commit hash, final status, Windows binary artifact name, Docker build status, and Render URL.
- [x] Run `npm test -- tests/ci tests/docs`; expected failure.
- [x] Add GitHub Actions and `.gitlab-ci.yml` using `npm ci` and `npm run ci:offline`.
- [x] Add `docs/verification/ci.md` with empty fields that must be filled during final delivery.
- [x] Update README with direct dependency purpose/license table, unsigned binary warning, Docker/Render deployment instructions, and a public mock-only WebUI URL field that cannot remain pending at final delivery.
- [x] Create `REFLECTION.md` skeleton only, clearly stating that the 1500-2500 Chinese-character body must be student-authored.
- [x] Add Final Delivery Gate instructions: push to GitHub and NJU GitLab, wait for final pipelines, record real run URLs and commit hashes, download and run Windows artifact, deploy Render, verify `/healthz`, run predefined public mock demo, write real URL into README, write real CI data into `docs/verification/ci.md`, and confirm student-authored `REFLECTION.md`.
- [ ] Run `npm run ci:offline`, `npm run build`, `npm run build:binary`, Docker build/run health check, all mechanism demos, and final public deployment checks. Final public deployment checks must pass before Task 17 is marked complete.
- [ ] After final delivery evidence is real, commit it:

```bash
git add README.md docs/verification/ci.md REFLECTION.md PLAN.md AGENT_LOG.md
git commit -m "docs: record final delivery evidence"
```

- [ ] Confirm the final GitHub Actions and NJU GitLab pipelines correspond to the final delivery evidence commit and both pass.
- [x] Commit: `docs: add ci evidence and final delivery gate`.

Task 17 commit: `fae9940939c24ce5c2c04837bd4c180d9fd7fce8`. Adds dual CI configs, deterministic demo script, README delivery sections, final evidence placeholders, reflection skeleton, CI/docs tests, and a CI stability setting for full-suite Vitest.

Task 17 review fix commit: `0e7e35d095bff29e90d7a7dfbdb2e3805d99a1b8`. Adds RED coverage and workflow checks for Windows binary smoke exit codes, plus GitLab Docker-in-Docker connection variables and README smoke exit expectations.

Final branch review fix commits:

- `f7dea6ef2c60d95291490352da15a15b5c299248`. Adds CLI regression coverage and composition wiring so an OpenAI-compatible provider credential is shared with `JsonTraceStore` redaction and cannot leak through parsed LLM messages/actions in persisted traces.
- `52c2433952ce995dbb7ad76684c5031087e1bf8d`. Extends the same configured-secret redaction to `JsonMemoryStore` checkpoints and `FileRunSnapshotStore` pending snapshots, with RED coverage for memory and approval snapshot persistence.
- `df6e60099e9fa16385b3065015141137a090eb3c`. Redacts CLI JSON `RunResult` output with the same resolved provider secret list and strengthens snapshot coverage so the secret is present in a persisted pending action before redaction.
- `dbf55e71d9d0d834694c85c64e2247ea700ab34f`. Redacts persisted approval records with the same configured secret list and narrows field-name redaction so non-secret `credentialRef` runtime identity remains resumable.

Pre-PR review fix commit: `f66325439eeb6e72a574c6b23c6713a07ad28831`. Fixes OpenAI-compatible timeout cancellation with `AbortSignal`, default fetch transport classification for non-JSON HTTP errors, and fail-closed handling for secret-bearing pending approval executable state so raw secrets are not persisted and redacted placeholder actions are not later executed.

Pre-PR scoped review fix commit: `5ed0d2e416d741882fb5f6fbae232b251d7b1496`. Fixes the snapshot-only secret ordering gap by saving/verifying the resumable snapshot before writing the approval record and rolling back snapshots if approval persistence fails.

Pre-PR CI stability fix commit: `d14c213ada457c16c3822b0b244f0a9264df87f6`. Adds RED CI configuration coverage requiring the Vitest offline suite to run with one worker, then sets `maxWorkers: 1` so the slow jsdom WebUI project does not intermittently starve the server tests during full-suite local and CI execution.

Task 17 final delivery evidence remains open until real GitHub Actions, NJU GitLab, Docker/Render, public mock WebUI URL, downloaded Windows artifact smoke, and student-authored `REFLECTION.md` evidence are recorded.

## 2026-08-05 — Task 17 Post-Completion: GitLab DinD Removal and Contract Sync

**Background:** The original Task 17 plan required GitLab CI to include a Docker build job using `docker:27-dind`. The fix commit `0e7e35d` added `DOCKER_HOST` and `DOCKER_TLS_CERTDIR` variables for this purpose.

**Runtime finding:** When the NJU GitLab shared runner executed the Docker-in-Docker job, the DinD service failed with a mount permission denied error. The Docker daemon did not listen on port 2375/2376. This was not a Dockerfile build failure — the Dockerfile itself is correct and builds successfully on GitHub Actions. The root cause was that the NJU GitLab shared runner lacked the `privileged` capability required for DinD.

**Human decision (2026-08-05):** Remove the DinD job from `.gitlab-ci.yml`. The GitLab scope is contracted to the course-required `unit-test` job running `npm ci`, `npm run ci:offline`, and `npm run demo:deterministic`. Docker build, Windows binary build/smoke, and artifact upload remain on GitHub Actions.

**Contract RED/GREEN verification:**
- RED: `tests/ci/ci.test.ts` asserted that `.gitlab-ci.yml` does NOT contain `docker:27-dind` or `DOCKER_HOST` — this test already passed after the GitLab CI was simplified in commit `ae2a74f`.
- GREEN: The same test continues to pass. The test now verifies the real intent: GitLab runs `unit-test` with offline tests and demos; Docker build is covered by GitHub Actions.

**Documentation sync scope:**
- `.gitlab-ci.yml`: Removed unused `package` stage, kept only `test` stage with `unit-test`.
- `SPEC.md` §15: Revised to state that GitHub Actions covers Docker build; NJU GitLab shared runners do not support privileged DinD.
- `README.md`: Revised CI section to explicitly describe platform responsibilities.
- `tests/ci/ci.test.ts`: Contract already aligned with the new reality.
- `PLAN.md` (this section): Records the decision and its rationale.
- `SPEC_PROCESS.md`: Records the post-spec revision.
- `AGENT_LOG.md`: Records the operational log.

**Remaining pending:**
- Render deployment and final evidence commit.
- Student-authored `REFLECTION.md` body.
- Final GitHub Actions and NJU GitLab pipelines for the final delivery commit.

Task 17 is not marked as fully complete because the external evidence items listed above are still pending.

## Self-Review Checklist

- Spec coverage: every V0 requirement in `SPEC.md` maps to one or more tasks above.
- Cold-start order: cold-start validation happens before Task 1 and before formal implementation.
- Main contribution: Task 7 and Task 8 prove feedback classification, reinjection, retry, and no-progress through deterministic tests.
- No empty-shell acceptance: CLI, demos, WebUI, Docker, and CI tests inspect real behavior and shared core outputs, not only fixed text or declared names.
- Type consistency: `RunResult`, `RunStopReason`, `GovernanceDecision`, `ToolResult`, and `FeedbackResult` match SPEC names.
- Scope boundary: no task implements non-goals as V0 requirements.
- Distribution: Windows x64 single-file executable is primary; Docker is Linux runtime and Render deployment path.
- Delivery: README, `REFLECTION.md`, and `docs/verification/ci.md` cover final course checklist items.

## 2026-08-05 — Task 17 Render Evidence and Evaluator Guide

**Background:** Render deployment was deferred to the human operator during Phase 1. The human created the Render Web Service, and the agent performed public verification.

**Human actions:**
- Created Render Web Service `nju-agent-harness-demo` from `main` branch using `render.yaml` and `Dockerfile`.
- Set `MOCK_ONLY=true`, single free instance, health check `/healthz`.
- Public URL: `https://nju-agentharness-demo.onrender.com/`.

**Agent verification (2026-08-05):**
- All 14 API tests passed: `/`, `/healthz`, `/api/scenarios`, 4 scenarios, approve/reject flow, 6 invalid-input rejections.
- Full evidence in `docs/verification/render.md`.

**Example config defect fix:**
- `harness.config.example.json` referenced `examples/mock-script.json` which did not exist.
- Created `examples/mock-scripts/basic-run.json` — a two-round scripted mock that reads `README.md` and completes.
- Added TDD tests: mock script existence check, full `harness run` execution.
- RED: new test failed before `basic-run.json` existed.
- GREEN: tests pass after creating the script and updating the config.

**README evaluator guide:**
- Added Evaluator Quick Start at the top with public URL and 5-minute audit path.
- Added complete CLI command reference with exit codes table.
- Added demo scenarios table with mechanism descriptions.
- Added configuration reference with field table and provider examples.
- Expanded WebUI section with API endpoints, security boundaries, free instance notes.
- Expanded Distribution section with GitHub Actions artifact download instructions.
- Split dependency licenses into Runtime / Web Build / Test / Packaging categories with actual license metadata from installed packages.

**Documentation sync:**
- `SPEC.md`: Updated all "temporary" references to reflect the deployed Render service.
- `docs/verification/render.md`: Created with full verification evidence.
- `docs/verification/final-checklist.md`: Created with course requirement compliance matrix.
- `docs/verification/ci.md`: Updated with Render evidence and pending status.
- `README.md`: Rewritten as evaluator audit guide.
- `tests/docs/readme.test.ts`: Updated to verify real Render URL, evaluator quick start, render.md, final-checklist.md.
- `SPEC_PROCESS.md`: Added post-implementation revision section.
- `AGENT_LOG.md`: Added DELIVERY-002 log entry.

**Remaining pending:**
- Student-authored `REFLECTION.md` body.
- Final GitHub Actions + NJU GitLab CI both PASS on reflection commit.

## 2026-08-05 — Final Evidence Closeout

**PR #6:** Merged as `07e7976942f54db3e0206bde6c1608474b9e92d9` (merge commit).

**Final evidence reconciliation (this task):**
- GitHub Actions run #30994601454: PASS (all 3 jobs).
- NJU GitLab pipeline #317991: PASS (unit-test PASS).
- GitHub Release 1.0: verified, asset `nju-agent-harness-win-x64.exe` (76,950,832 bytes, SHA-256 `B23EA583...`).
- Render deploy SHA: `07e7976...` (human-confirmed from Dashboard).
- Render status: live.
- `origin/main` = `nju/main` = `07e7976...` — commit match confirmed.

**Cleanup:**
- Removed all stale placeholder markers from delivery documents.
- Updated `docs/verification/ci.md` with runtime-verified candidate evidence.
- Updated `docs/verification/render.md` with deploy SHA and live status.
- Updated `docs/verification/final-checklist.md` with real PR count, CI URLs, Release asset, Render SHA.
- Fixed README provider check description (mock readiness, not network reachability).
- Fixed README config table (flat `llm` fields, not nested `llm.openaiCompatible`).
- Fixed README credentialRef description (exact key, not `<REF>_API_KEY` transformation).
- Added evaluator/submission links table to README.
- Added `tests/docs/finalEvidence.test.ts` with 20 assertions covering all evidence documents.

**Verification:** Full test suite passes, typecheck passes, demo passes, build passes, binary builds.
