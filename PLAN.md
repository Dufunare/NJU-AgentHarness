# Coding Agent Harness V0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the course-deliverable AI4SE Coding Agent Harness V0: a minimal deterministic coding harness whose core contribution is feedback reinjection, retry, and no-progress termination.

**Architecture:** Implement one UI-agnostic `HarnessCore` and reuse it from CLI, WebUI, demos, and tests. Keep modules small: config, data model, action parsing, LLM providers, tools, governance, approval state, memory, trace, feedback, core loop, CLI, Web API/UI, packaging, and CI. `ScriptedMockLLM` is the deterministic baseline; the OpenAI-compatible provider is experimental and tested only through mock HTTP transport.

**Tech Stack:** Node.js 22 LTS, TypeScript strict mode, Vitest, Zod, Commander, Fastify, Vite + React + TypeScript, Open Design operational-tool guidance, `@yao-pkg/pkg` for the tested single-file Windows x64 executable, Linux x64 Docker, Render Docker Web Service mock-only deployment, GitHub Actions, and NJU GitLab CI.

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
- Every formal task must use TDD: failing test, observed failure, minimal implementation, passing verification, review, commit.

---

## Pre-Implementation Gate: Cold-Start Validation

This gate happens after SPEC/PLAN consistency review and before Task 1. It is not an implementation task.

- [ ] Give a fresh non-primary agent only `SPEC.md`, `PLAN.md`, and the repository tree.
- [ ] Ask it to attempt one core task and one delivery task without prior conversation history.
- [ ] Record every ambiguity, false start, or missing interface in `SPEC_PROCESS.md`.
- [ ] Revise `SPEC.md` or `PLAN.md` if the cold-start result exposes a real ambiguity.
- [ ] Obtain human confirmation before formal Task 1 begins.

Expected evidence in `SPEC_PROCESS.md`:

```markdown
## YYYY-MM-DD - Cold-start Validation

- Agent context provided: SPEC.md, PLAN.md, repository tree.
- Tasks attempted:
- Ambiguities found:
- Revisions made:
- Human confirmation:
```

## Formal Implementation Protocol

For each formal task:

- [ ] Use a feature branch or one of these implementation worktrees when execution starts: `feature/core-loop`, `feature/governance`, `feature/feedback`, or `feature/delivery`.
- [ ] Use a fresh subagent for the task when using subagent-driven development.
- [ ] Write failing tests first and run the narrow failing command.
- [ ] Implement the minimum real behavior needed to pass the test.
- [ ] Run the narrow test, then the relevant regression command.
- [ ] Review SPEC compliance and code quality before commit.
- [ ] Fix critical review findings before moving on.
- [ ] Commit the task and record the commit hash in `PLAN.md` or `AGENT_LOG.md`.
- [ ] Record human modifications in `AGENT_LOG.md`.

Do not create one worktree per task. Use the four worktrees above to keep related state together while still using fresh task agents.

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
src/web/app/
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

```ts
export type ToolName = "read_file" | "write_file" | "run_command" | "run_tests";

export type AgentDecision =
  | { type: "done"; message: string; summary: string; raw: unknown }
  | { type: "call_tool"; message: string; tool: ToolName; args: Record<string, unknown>; raw: unknown }
  | { type: "invalid"; message: string; reason: string; raw: unknown };

export type GovernanceDecision =
  | { kind: "allow"; reason: string }
  | { kind: "deny"; classification: "guardrail_blocked"; reason: string }
  | { kind: "requires_approval"; classification: "approval_required"; reason: string; approvalRequest: ApprovalRequest };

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

export type RunStopReason =
  | "completed" | "waiting_for_approval" | "rejected" | "no_progress"
  | "max_rounds" | "wall_clock_budget_exceeded" | "fatal_error";

export type RunResult = {
  runId: string;
  status: "completed" | "stopped" | "waiting_for_approval" | "failed";
  stopReason: RunStopReason;
  rounds: number;
  traceId: string;
  finalMessage?: string;
  summary: string;
};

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
  });
  run(goal: string): Promise<RunResult>;
  approvePendingAction(runId: string): Promise<RunResult>;
  rejectPendingAction(runId: string): Promise<RunResult>;
}
```

## Task 1: Engineering Scaffold, Lockfile, and Shared Data Model

**Files:** create `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `src/types.ts`, `tests/types/types.test.ts`.

**Interfaces:** produces strict TypeScript project, `npm ci`, `npm run typecheck`, `npm test`, `npm run ci:offline`, and the shared types listed above.

- [ ] Write `tests/types/types.test.ts` asserting `RunStopReason` does not include `invalid_action`, `GovernanceDecision.kind` excludes timeout, and `RunResult` contains `runId`, `status`, `stopReason`, `rounds`, `traceId`, `finalMessage`, and `summary`.
- [ ] Run `npm test -- tests/types/types.test.ts`; expected failure before scaffold exists.
- [ ] Run `npm install` once to create `package-lock.json`. Dependencies: `zod`, `commander`, `fastify`, `@fastify/static`, `dotenv`, `keytar`. Dev dependencies: `typescript`, `vitest`, `vite`, `@vitejs/plugin-react`, `react`, `react-dom`, `@types/node`, `@yao-pkg/pkg`.
- [ ] Implement `src/types.ts` with the shared interfaces above and strict compiler settings.
- [ ] Run `npm ci`, `npm run typecheck`, and `npm test -- tests/types/types.test.ts`; expected pass.
- [ ] Commit: `chore: scaffold harness project`.

## Task 2: Config Loader, Defaults, and Output Limits

**Files:** create `src/config/schema.ts`, `src/config/loadConfig.ts`, `harness.config.example.json`, `tests/config/config.test.ts`.

**Interfaces:** `loadConfig(configPath: string): Promise<HarnessConfig>` normalizes paths relative to config file directory and rejects raw secrets.

- [ ] Write tests for valid config including `testCommand` and `outputLimits`, relative path normalization, missing `testCommand`, invalid output limit, raw `apiKey`, and memory/trace paths outside workspace.
- [ ] Run `npm test -- tests/config/config.test.ts`; expected failure.
- [ ] Implement Zod schema with required `testCommand`, `outputLimits.stdoutChars`, `outputLimits.stderrChars`, and `outputLimits.fileContentChars`.
- [ ] Normalize `workspaceRoot`, `llm.mockScriptPath`, `memory.path`, and `trace.path` relative to the config directory.
- [ ] Ensure `.harness/` defaults are inside the canonical workspace.
- [ ] Update `harness.config.example.json` with:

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

- [ ] Run `npm test -- tests/config/config.test.ts` and `npm run typecheck`; expected pass.
- [ ] Commit: `feat: add validated harness config`.

## Task 3: Action Parsing and ScriptedMockLLM

**Files:** create `src/llm/provider.ts`, `src/llm/actionParser.ts`, `src/llm/scriptedMock.ts`, `tests/llm/actionParser.test.ts`, `tests/llm/scriptedMock.test.ts`.

**Interfaces:** `parseAgentResponse(raw: unknown, enabledTools: ToolName[]): AgentDecision`; `ScriptedMockLLM.next(input): Promise<AgentDecision>`.

- [ ] Write parser tests for `done`, valid tool call, unknown tool, disabled tool, invalid JSON, missing fields, and invalid args. Invalid responses must return `AgentDecision.type = "invalid"` rather than throwing.
- [ ] Write mock tests where a second script step only returns after `feedbackClassification: "test_failure"` and `contextContains: "TEST_FAILURE"` are present.
- [ ] Run `npm test -- tests/llm`; expected failure.
- [ ] Implement Zod action schemas and redaction-ready raw capture.
- [ ] Implement `ScriptedMockLLM` input assertions: `feedbackClassification`, `contextContains`, `lastTool`, and `lastStopReason`.
- [ ] Run `npm test -- tests/llm` and `npm run typecheck`; expected pass.
- [ ] Commit: `feat: add deterministic llm contracts`.

## Task 4: Tool Registry, File Tools, Command Tools, and run_tests

**Files:** create `src/tools/toolTypes.ts`, `src/tools/toolRegistry.ts`, `src/tools/fileTools.ts`, `src/tools/commandTools.ts`, `tests/tools/tools.test.ts`.

**Interfaces:** `ToolRegistry.dispatch(action, config): Promise<ToolResult>`; registered tools are `read_file`, `write_file`, `run_command`, `run_tests`.

- [ ] Write tests proving disabled and unknown tools become `invalid_action`, `read_file` and `write_file` respect `outputLimits.fileContentChars`, process stdout/stderr are truncated with `[TRUNCATED]`, command timeout returns status `timeout`, and `run_tests` executes only `config.testCommand`.
- [ ] Include a negative test where the agent passes `{ command: "echo hacked" }` to `run_tests`; expected executed command is still `config.testCommand`.
- [ ] Run `npm test -- tests/tools/tools.test.ts`; expected failure.
- [ ] Implement a real `Map<ToolName, ToolHandler>` registry that filters by `enabledTools`.
- [ ] Implement `read_file`, `write_file`, `run_command`, and `run_tests` as distinct handlers; `run_tests` may share process execution helper code but must return `tool: "run_tests"`.
- [ ] Run `npm test -- tests/tools/tools.test.ts`; expected pass.
- [ ] Commit: `feat: add tool registry and core tools`.

## Task 5: Workspace Boundary, Dangerous Commands, and Approval State

**Files:** create `src/governance/pathPolicy.ts`, `src/governance/commandPolicy.ts`, `src/governance/governance.ts`, `src/approvals/approvalStore.ts`, `tests/governance/governance.test.ts`.

**Interfaces:** `GovernanceEngine.evaluate(action, state): Promise<GovernanceDecision>`; `ApprovalStore` persists pending action by `runId`.

- [ ] Write tests for `foo/../.harness/memory.json` protected-path denial, symlink escape denial, command allow, dangerous command denial, approval-required command, approve resume state, and reject state.
- [ ] Run `npm test -- tests/governance/governance.test.ts`; expected failure.
- [ ] Implement canonical path checks: use realpath for existing paths; for new writes, realpath the nearest existing parent and join the final segment; require final canonical path inside canonical workspace.
- [ ] Deny agent writes to protected `.harness/` runtime paths.
- [ ] Implement command classifier for workspace-external recursive deletion, privilege escalation, credential print/export, network publishing/deployment commands, and approval-policy matches.
- [ ] Persist pending approvals under `.harness/approvals/`.
- [ ] Run `npm test -- tests/governance/governance.test.ts`; expected pass.
- [ ] Commit: `feat: add governance and approval state`.

## Task 6: Memory, Trace, and Redaction

**Files:** create `src/memory/memoryStore.ts`, `src/trace/redact.ts`, `src/trace/traceStore.ts`, `tests/memory/memory.test.ts`, `tests/trace/trace.test.ts`.

**Interfaces:** `MemoryStore.loadContext(): Promise<ContextMessage[]>`; `TraceStore.append(entry): Promise<void>`; `redactSecrets(value, secrets): unknown`.

- [ ] Write tests for missing memory initialization, invalid memory JSON pre-loop failure, fixed context injection order, checkpoint write, incremental trace persistence, fatal trace persistence, and redaction of `AgentDecision.raw`, secret fields, and configured secret values.
- [ ] Run `npm test -- tests/memory tests/trace`; expected failure.
- [ ] Implement JSON memory with `project_notes` before `checkpoints` in context.
- [ ] Implement append-only trace entries persisted on each state change, not only at run end.
- [ ] Ensure trace and memory paths default to protected `.harness/` paths.
- [ ] Run `npm test -- tests/memory tests/trace`; expected pass.
- [ ] Commit: `feat: add memory and trace stores`.

## Task 7: Deterministic Feedback, Sensor Report, Retry, and No-Progress

**Files:** create `src/feedback/processSensor.ts`, `src/feedback/classifier.ts`, `src/feedback/fingerprint.ts`, `src/feedback/retryPolicy.ts`, `tests/feedback/feedback.test.ts`.

**Interfaces:** `buildSensorReport(toolResult, outputLimits): SensorReport`; `classifyFeedback(input): FeedbackResult`; `NoProgressTracker.record(fingerprint): boolean`.

- [ ] Write tests for pass, test failure, command error, timeout, guardrail blocked, approval required, approval rejected, invalid action, stable failure summary, stable truncation, and no-progress after threshold.
- [ ] Write a fingerprint test proving timestamp, run id, duration, trace id, and temp absolute paths do not change the fingerprint.
- [ ] Run `npm test -- tests/feedback/feedback.test.ts`; expected failure.
- [ ] Implement `ProcessResultSensor` for `run_tests` and command results with failed-test extraction from common output patterns and bounded excerpts.
- [ ] Implement fixed severity mapping and feedback context messages containing stable classification tokens such as `TEST_FAILURE`, `TIMEOUT`, and `NO_PROGRESS`.
- [ ] Implement no-progress using normalized action + normalized tool result + stable failure summary.
- [ ] Ensure no-progress writes a final `FeedbackResult` classification and trace entry when used by core.
- [ ] Run `npm test -- tests/feedback/feedback.test.ts`; expected pass.
- [ ] Commit: `feat: add deterministic feedback loop`.

## Task 8: HarnessCore Complete Loop

**Files:** create `src/core/context.ts`, `src/core/harnessCore.ts`, `tests/core/harnessCore.test.ts`.

**Interfaces:** `new HarnessCore({ config, llm, tools, governance, feedback, memory, trace, approvals })`; `run`, `approvePendingAction`, `rejectPendingAction`.

- [ ] Write integration tests for config -> memory -> context -> LLM -> parse action -> maxRounds -> governance -> tool registry -> ToolResult -> feedback -> trace -> feedback reinjection -> next/stop.
- [ ] Include tests proving pass does not complete until later `done`, invalid action is reinjected as feedback, dangerous actions do not reach tools, approval resumes same run, rejection records feedback, and fatal errors still create trace.
- [ ] Run `npm test -- tests/core/harnessCore.test.ts`; expected failure.
- [ ] Implement deterministic context order: system rules, config summary, memory, goal, prior observations.
- [ ] Implement run guards for max rounds and wall-clock budget in core, not governance.
- [ ] Implement stop reasons exactly from `RunStopReason`.
- [ ] Return full `RunResult` with `runId`, `status`, `stopReason`, `rounds`, `traceId`, `finalMessage`, and `summary`.
- [ ] Run `npm test -- tests/core/harnessCore.test.ts`; expected pass.
- [ ] Commit: `feat: add harness core loop`.

## Task 9: Mock Mechanism Demos and E2E Acceptance

**Files:** create `src/demos/scenarios.ts`, `tests/acceptance/mechanisms.test.ts`, `examples/mock-scripts/*.json`.

**Interfaces:** `runDemoScenario(name): Promise<{ runResult: RunResult; traceEntries: TraceEntry[] }>` for `guardrail-block`, `feedback-correction`, `no-progress`, and `approval-flow`.

- [ ] Write acceptance tests that inspect behavior, not demo-name strings: guardrail action has no tool result, feedback correction contains failing test feedback before corrective write, no-progress stops with `no_progress`, and approval flow reaches `waiting_for_approval` then resumes or rejects.
- [ ] Run `npm test -- tests/acceptance/mechanisms.test.ts`; expected failure.
- [ ] Implement predefined demo scenarios using `ScriptedMockLLM` and disposable workspaces.
- [ ] Ensure all demos run offline and make no real provider calls.
- [ ] Run `npm test -- tests/acceptance/mechanisms.test.ts`; expected pass.
- [ ] Commit: `test: add deterministic mechanism demos`.

## Task 10: Experimental Provider and Credential Management

**Files:** create `src/llm/openaiCompatible.ts`, `src/credentials/store.ts`, `src/credentials/osKeychain.ts`, `src/credentials/envStore.ts`, `.env.example`, `tests/provider/openaiCompatible.test.ts`, `tests/credentials/credentials.test.ts`.

**Interfaces:** `OpenAICompatibleProvider` with injectable HTTP transport; `CredentialStore.set/status/clear/get`.

- [ ] Write provider tests for success, HTTP non-2xx, transport error, timeout, empty response, and invalid action JSON.
- [ ] Write credential tests for OS keychain adapter contract with test double, environment fallback, `.env` fallback warning, status present/missing, clear, and missing credential first-run behavior.
- [ ] Run `npm test -- tests/provider tests/credentials`; expected failure.
- [ ] Implement provider as single-turn non-streaming only, with fixed timeout and basic error normalization.
- [ ] Implement credential resolution order: OS keychain, environment or `.env` fallback, missing.
- [ ] Ensure interactive real-provider CLI run offers hidden credential input when missing; non-interactive mode fails before LLM call and prints setup command without echoing a secret.
- [ ] Add `.env` to `.gitignore` and `.env.example` with variable names only.
- [ ] Run `npm test -- tests/provider tests/credentials`; expected pass.
- [ ] Commit: `feat: add experimental provider credentials`.

## Task 11: Functional CLI

**Files:** create `src/cli/index.ts`, `tests/cli/cli.test.ts`, modify `package.json`.

**Interfaces:** commands `harness run --config <path> "<goal>"`, `harness demo <scenario>`, `harness trace <run-id>`, `harness config validate --config <path>`, `harness provider check --config <path>`, `harness provider credential set/status/clear <ref>`, `harness approve <run-id>`, `harness reject <run-id>`.

- [ ] Write CLI tests using fakes to verify each command calls the correct core/provider/credential interface and returns stable exit codes `0`, `1`, `2`, `3`, and `4`.
- [ ] Include demo CLI tests that assert returned `RunResult` and trace summaries, not fixed dummy strings.
- [ ] Run `npm test -- tests/cli/cli.test.ts`; expected failure.
- [ ] Implement Commander commands wired to real modules.
- [ ] Ensure `provider credential set` uses hidden input and never echoes the secret.
- [ ] Ensure `trace` reads persisted trace by run id.
- [ ] Run `npm test -- tests/cli/cli.test.ts` and `npm run build`; expected pass.
- [ ] Commit: `feat: add functional cli`.

## Task 12: Thin Web API and Minimal WebUI

**Files:** create `src/web/server.ts`, `src/web/app/*`, `tests/web/server.test.ts`, `tests/web/publicMode.test.ts`.

**Interfaces:** endpoints `GET /api/scenarios`, `POST /api/run-demo`, `GET /api/run/:id`, `POST /api/run/:id/approve`, `POST /api/run/:id/reject`, `GET /healthz`.

- [ ] Write API tests proving endpoints call the same `HarnessCore` demo API, return run status, trace entries, feedback classifications, stop reason, and approval pending state.
- [ ] Write public-demo-mode tests proving no real provider is registered, no credential store is read, arbitrary scenario ids are rejected, user-supplied commands are rejected, disposable workspace is used, and command execution is allowlisted.
- [ ] Run `npm test -- tests/web`; expected failure.
- [ ] Implement Fastify API as a thin shell over the same core/demo functions used by CLI.
- [ ] Implement one Vite/React screen with scenario select, Run, current status, per-round decision/action, governance result, tool result, feedback classification, stop reason, and pending approve/reject controls.
- [ ] Keep UI operational and restrained per Open Design guidance; do not add account flows, project management, editor, router, or independent business logic.
- [ ] Run `npm test -- tests/web` and `npm run build`; expected pass.
- [ ] Commit: `feat: add thin webui`.

## Task 13: Windows Binary, Docker, Dual CI, and Delivery Documentation

**Files:** create `scripts/build-binary.mjs`, `Dockerfile`, `render.yaml`, `.github/workflows/ci.yml`, `.gitlab-ci.yml`, `docs/verification/ci.md`, `REFLECTION.md`, `tests/packaging/packaging.test.ts`, `tests/ci/ci.test.ts`, `tests/docs/readme.test.ts`; modify `README.md`, `AGENT_LOG.md`, `SPEC_PROCESS.md`, `package.json`.

**Interfaces:** primary Windows x64 single-file executable, Docker Web service on `$PORT`, GitHub Actions, NJU GitLab CI with `unit-test`, README delivery sections, CI evidence doc, and student reflection skeleton.

- [ ] Write packaging tests requiring `@yao-pkg/pkg`, output `artifacts/nju-agent-harness-win-x64.exe`, and README warning that the binary may be unsigned with safe verification/run steps.
- [ ] Write Docker tests requiring the container to start the Web service on `$PORT`, expose `/healthz`, and allow predefined demo API calls. The Docker command must not run a CLI demo and exit.
- [ ] Write CI file tests requiring GitHub Actions offline tests, deterministic demos, Windows binary smoke test (`--version`, `config validate`, `demo guardrail-block`), artifact upload, Docker build, and GitLab `unit-test`.
- [ ] Write README tests for project summary, installation, running, WebUI, distribution, directory structure, security boundaries, deployment URL, third-party dependencies/licenses, and CI evidence links.
- [ ] Run `npm test -- tests/packaging tests/ci tests/docs`; expected failure.
- [ ] Implement `build:binary` using `@yao-pkg/pkg` for `node22-win-x64`.
- [ ] Implement Docker as a Linux x64 source build that starts Web service with `PORT` and `MOCK_ONLY=true`.
- [ ] Add GitHub Actions and `.gitlab-ci.yml` using `npm ci` and `npm run ci:offline`; GitLab must contain a job named `unit-test`.
- [ ] Add `docs/verification/ci.md` fields for GitHub Actions URL, NJU GitLab pipeline URL or screenshot reference, commit hash, final status, Windows binary artifact name, and Docker build status.
- [ ] Update README with a public mock-only WebUI URL field pending final deployment, direct dependency purpose/license table, unsigned binary warning, Docker/Render deployment instructions, and security boundaries.
- [ ] Create `REFLECTION.md` skeleton only, clearly stating that the 1500-2500 Chinese-character body must be student-authored.
- [ ] Run `npm run ci:offline`, `npm run build`, `npm run build:binary`, Docker build/run health check, and all mechanism demos.
- [ ] Commit: `chore: add distribution ci and delivery docs`.

## Self-Review Checklist

- Spec coverage: every V0 requirement in `SPEC.md` maps to one or more tasks above.
- Cold-start order: cold-start validation happens before Task 1 and before formal implementation.
- Main contribution: Task 7 and Task 8 prove feedback classification, reinjection, retry, and no-progress through deterministic tests.
- No empty-shell acceptance: CLI, demos, WebUI, Docker, and CI tests inspect real behavior and shared core outputs, not only fixed text or declared names.
- Type consistency: `RunResult`, `RunStopReason`, `GovernanceDecision`, `ToolResult`, and `FeedbackResult` match SPEC names.
- Scope boundary: no task implements non-goals as V0 requirements.
- Distribution: Windows x64 single-file executable is primary; Docker is Linux runtime and Render deployment path.
- Delivery: README, `REFLECTION.md`, and `docs/verification/ci.md` cover final course checklist items.
