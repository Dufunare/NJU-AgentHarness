# SPEC: AI4SE Coding Agent Harness V0

## 1. Problem Statement

AI4SE Coding Agent Harness V0 is a minimal but complete coding-agent harness for the AI4SE final project. It demonstrates, with deterministic evidence, how a coding agent can be built from explicit engineering mechanisms instead of prompt instructions alone.

The target users are course evaluators, the project author, and future students who want to inspect a small harness that makes the agent loop, tool execution, governance, feedback, memory, configuration, CLI, WebUI, packaging, testing, and deployment boundaries visible.

The project is worth building because the course's central claim is that when the LLM performs much of the task reasoning, the engineer's value moves into the harness layer: feedback, governance, context, safety, observability, and distribution. V0 therefore prioritizes mechanisms that remain testable when the real LLM is removed.

## 2. V0 Scope

V0 is a course-deliverable harness, not an Agent OS. It must be small enough to finish with strong deterministic tests and complete enough to run an end-to-end coding-agent loop.

V0 includes:

- A self-implemented agent loop.
- A mockable LLM abstraction.
- `ScriptedMockLLM` as the deterministic runtime baseline.
- Tool dispatch for `read_file`, `write_file`, `run_command`, and `run_tests`.
- Minimal memory through structured project notes and checkpoints.
- Minimal governance through workspace boundaries, dangerous command interception, approval state, max rounds, and run budget checks.
- A minimal resumable approval flow.
- Feedback-loop mechanisms as the main contribution: deterministic sensors, failure classification, feedback reinjection, retry policy, and no-progress termination.
- Declarative configuration through `harness.config.json`.
- CLI as the primary development and testing entry point.
- A thin WebUI over the same `HarnessCore` API, runnable locally and deployable as a mock-only public demonstration.
- Credential management with an OS keychain adapter.
- Single-file Windows x64 binary build, Docker startup, and CI paths.

## 3. Non-goals

The following capabilities are excluded from V0:

- MCP.
- Skill systems.
- Multi-agent orchestration.
- Parallel scheduling.
- Read/write locking.
- Vector memory.
- Embedding-based retrieval.
- Complex RAG.
- Cross-project global registries.
- Full Agent OS behavior.
- Production-grade real provider management.

Capabilities listed as non-goals are not V0 acceptance criteria.

## 4. User Stories

1. As a course evaluator, I can run the automated test suite without network access or real LLM credentials so that I can verify the harness mechanisms deterministically.
2. As a project author, I can script a mock LLM sequence with input assertions so that I can prove feedback was reinjected before the mock returns the corrective action.
3. As a CLI user, I can start a harness run from a declarative config so that the same behavior can be repeated locally and in CI.
4. As a WebUI user, I can inspect a local or mock-only deployed harness run so that I can see decisions, actions, tool results, feedback classifications, stop reasons, and approval-pending state.
5. As a safety reviewer, I can verify that dangerous commands and path escapes are stopped before tool execution so that governance is enforced by code.
6. As a human approver, I can approve or reject a pending action and resume or terminate the run through a minimal HITL flow.
7. As an integration reviewer, I can inspect an experimental OpenAI-compatible provider so that I can see the LLM abstraction is able to call a real-style API without making CI depend on it.
8. As a credential owner, I can set, check, update, and clear provider credentials without storing raw keys in project config or trace output.

## 5. Architecture

V0 uses a TypeScript / Node.js single repository. The core design is a UI-agnostic `HarnessCore`. CLI, WebUI, tests, and mechanism demos all call this same core API.

### 5.1 Components

- `core`: owns the agent loop, context assembly, LLM invocation, action parsing, tool dispatch coordination, feedback reinjection, trace recording, resumable approval handling, and stop-condition handling.
- `llm`: defines `LLMProvider`, `ScriptedMockLLM`, and an experimental OpenAI-compatible provider.
- `credentials`: defines `CredentialStore`, implements an OS keychain adapter, and provides environment variable and `.env` development fallbacks.
- `tools`: registers tool schemas and implements `read_file`, `write_file`, `run_command`, and `run_tests`.
- `governance`: performs policy judgment and approval state transitions before tool execution.
- `feedback`: classifies tool and sensor outcomes, builds feedback observations, applies retry policy, and detects no-progress loops.
- `memory`: reads and writes structured JSON `project_notes` and `checkpoints`.
- `config`: loads and validates `harness.config.json`.
- `trace`: records each round's redacted decision, governance result, action, tool result, feedback classification, approval state, and stop reason.
- `cli`: provides the primary development and testing entry point.
- `webui`: provides a local and deployable visualization shell over `HarnessCore`.

### 5.2 Component Diagram

```mermaid
flowchart TD
  Config["config: harness.config.json"] --> Core["HarnessCore"]
  Memory["memory: .harness/memory.json"] --> Core
  Core --> LLM["LLMProvider"]
  Credentials["CredentialStore"] --> LLM
  LLM --> Core
  Core --> Governance["governance: policy + approval state"]
  Governance --> Trace["trace"]
  Governance --> Core
  Core --> Tools["tools"]
  Tools --> Feedback["feedback"]
  Feedback --> Core
  Feedback --> Trace
  Core --> Trace
  CLI["CLI"] --> Core
  WebUI["Thin WebUI"] --> Core
```

## 6. Technology Choices

- Runtime: Node.js 22 LTS.
- Language: TypeScript with `strict` mode enabled.
- Test framework: Vitest, because it is fast, TypeScript-friendly, and suitable for deterministic unit and integration tests.
- Schema validation: Zod, used for config, mock scripts, actions, trace records, and provider responses.
- CLI framework: Commander, used for stable command structure and exit-code handling.
- Web service: Fastify, used to expose a small local or mock-only deployed API over `HarnessCore`.
- Web page: Vite + React + TypeScript, used for a primarily observational operational UI with minimal approve/reject controls.
- WebUI design system: Open Design operational-tool guidance. The UI must be dense, restrained, inspectable, and focused on state, traces, classifications, and actions. No marketing hero, account flows, or decorative product shell.
- Packaging: V0 produces a tested single-file Windows x64 executable. The packaging utility is selected in `PLAN.md`. The artifact may be unsigned; README must document possible Windows first-run warnings and how users can verify and run it safely.
- Native artifact target: Windows x64.
- Container target: Linux x64.
- Public WebUI deployment target: Render Docker Web Service running a single-instance mock-only demo for course evaluation.
- CI targets: GitHub Actions and NJU GitLab CI.

Rationale: this stack keeps one language across harness core, CLI, WebUI, configuration validation, mock tests, provider protocol tests, binary packaging, and Docker startup while avoiding a large framework dependency.

## 7. Core Data Flow

1. `config` loads and validates `harness.config.json`.
2. `memory` reads structured project notes and checkpoints from `.harness/` unless configured otherwise.
3. `core` assembles context in a fixed order: system rules, config summary, memory, goal, and prior observations.
4. `core` calls `LLMProvider.next(context, toolMenu)` and receives `LlmOutput`.
5. `core` parses the output through `parseAgentResponse` into a structured `AgentDecision`.
6. `core` evaluates run guards such as `maxRounds` and wall-clock budget.
7. `governance` evaluates the action and returns a `GovernanceDecision`.
8. If governance allows the action, `tools` executes it and returns a normalized `ToolResult`.
9. `feedback` classifies the result and builds the next observation.
10. `core` injects the observation into context for the next round.
11. `trace` persists every state-changing step, not only session-end summaries.
12. `core` stops on explicit `done`, waiting approval, rejected approval, no progress, max rounds, wall-clock budget exceeded, or fatal error.

`pass` is feedback, not a direct completion signal. A passing `run_tests` result is injected into context; only an explicit subsequent `done` action marks the run as `completed`.

## 8. Domain and Mechanism Design

The domain is coding-agent execution. V0's mechanisms are code mechanisms, not prompt-only requirements.

### 8.1 Actions and Tools

The agent may request four tool actions:

- `read_file`: read a file within the configured workspace.
- `write_file`: write a file within the configured workspace.
- `run_command`: run an allowed command with timeout and normalized output.
- `run_tests`: run the configured test command with timeout and normalized test output.

Every tool has a schema, normalized result type, and deterministic tests. Tool execution only occurs after governance returns `allow`.

V0 does not automatically run verification after every file write. `run_tests` is an explicit agent tool action. It only executes the configured `testCommand`; the agent cannot replace it with arbitrary arguments. If lint or typecheck checks are needed, they may be included inside `testCommand`; V0 does not implement a separate sensor framework.

`write_file` must not modify protected runtime state under `.harness/` unless the action is an internal core operation. Agent-requested writes to `.harness/` are denied.

### 8.2 Objective Feedback Signals

The feedback layer uses deterministic signals:

- Tool success or failure.
- Process exit code.
- Tool-level timeout status.
- Test command result.
- Stable output excerpts.
- Governance decision.
- Invalid action parsing result.
- Repeated action/result fingerprints.

The feedback layer classifies outcomes as:

- `pass`.
- `test_failure`.
- `command_error`.
- `guardrail_blocked`.
- `approval_required`.
- `approval_rejected`.
- `timeout`.
- `invalid_action`.
- `no_progress`.
- `fatal_error`.

These classifications are injected into the next round context and written to trace.

### 8.3 Dangerous Actions

Dangerous actions are identified before tool execution. V0 blocks or pauses:

- Workspace path escapes.
- System-level or workspace-external recursive deletion.
- Commands that attempt privilege escalation.
- Commands that export, print, or persist credentials.
- Network publishing or deployment commands.
- Commands outside the configured approval policy.
- Agent writes to protected `.harness/` runtime files.

Dangerous actions either return `deny` or `requires_approval`; they do not reach tool execution unless a human approval resumes the run.

### 8.4 Memory Needs

V0 memory is intentionally small:

- `project_notes`: project conventions and human decisions.
- `checkpoints`: summaries of run state.

Memory uses local JSON storage, defaulting to `.harness/memory.json`. No vector memory, embeddings, or complex retrieval are implemented.

### 8.5 Main Contribution

The main contribution is the feedback loop: deterministic sensors, failure classification, feedback reinjection, retry policy, and no-progress termination. The mechanism must be demonstrable with `ScriptedMockLLM` and unit/integration tests without real LLM calls.

## 9. Functional Specification

### 9.1 Agent Loop

Input: validated config, goal, initial memory, selected LLM provider, and tool menu.

Behavior: runs bounded rounds of decision, run-guard evaluation, governance, optional tool execution, feedback classification, context reinjection, and trace recording.

Output: final `RunResult` containing run id, status, stop reason, round count, trace id, final message, summary, and optional approval id for pending runs.

Boundary conditions:

- Stops when `maxRounds` is reached with `RunStopReason.max_rounds`.
- Stops when wall-clock budget is exceeded with `RunStopReason.wall_clock_budget_exceeded`.
- Stops when waiting for approval.
- Stops when approval is rejected.
- Stops when no-progress threshold is reached.
- Stops on invalid config before any LLM call.
- Does not mark a run completed merely because tests pass.
- Does not stop immediately on `invalid_action`; invalid actions are feedback and can be retried until retry/no-progress policy stops the run.

Errors:

- Invalid action becomes `invalid_action` feedback and is reinjected into context.
- Fatal internal errors become `fatal_error` run results and trace entries.
- Fatal error still produces a trace entry.

### 9.2 LLM Abstraction

Input: context messages and tool menu.

Behavior: `LLMProvider.next` returns `LlmOutput`, which is then parsed by the same action parser used for real and mock providers.

Output: assistant text plus action.

Flow:

```text
LLMProvider.next
-> LlmOutput
-> parseAgentResponse
-> AgentDecision
```

Boundary conditions:

- `ScriptedMockLLM` is the deterministic baseline.
- Each scripted step may include input assertions such as `feedbackClassification`, `contextContains`, `lastTool`, and `lastStopReason`.
- A scripted step returns its raw scripted `respond` output only when its input assertions match the current context; otherwise the mock fails the test.
- `ScriptedMockLLM` does not bypass the parser; mock and real provider outputs both flow through `parseAgentResponse`.
- Experimental OpenAI-compatible Provider supports only single-turn non-streaming requests, fixed timeout with request abort, and basic error normalization.

Example mock step:

```json
{
  "expect": {
    "feedbackClassification": "test_failure",
    "contextContains": "TEST_FAILURE"
  },
  "respond": {
    "message": "I will correct the file.",
    "action": {
      "type": "call_tool",
      "tool": "write_file",
      "args": {
        "path": "src/example.ts",
        "content": "export const value = 1;\n"
      }
    }
  }
}
```

Errors:

- Mock assertion mismatch is a test failure.
- Provider timeout aborts the in-flight transport through `AbortSignal` and reports a stable timeout error.
- HTTP non-success responses are classified as HTTP errors even when the response body is not JSON; response bodies and credentials are not echoed in the normalized error.
- Successful malformed provider responses are classified as response errors.
- Real provider behavior is not used for CI online tests.

### 9.3 Tool Dispatch

Input: allowed action and tool arguments.

Behavior: dispatches to exactly one registered tool, runs it under configured limits, and normalizes the result.

Output: `ToolResult` with status, stdout/stderr or content, exit code where applicable, and stable metadata.

Boundary conditions:

- Unknown tool becomes `invalid_action`.
- Tool execution only happens after governance returns `allow`.
- Command timeout is reported by the tool layer as `ToolResult.status = timeout`.
- `run_tests` always executes `config.testCommand`; action arguments cannot override the command.

Errors:

- Command failures are returned as data, not uncaught exceptions.
- Timeout returns `timeout` metadata and is classified by feedback as `timeout`.

### 9.4 Governance

Input: proposed action, config, current run state, and resolved workspace metadata.

Behavior: performs policy judgment and approval state transition only. Governance does not execute tools and does not depend on the LLM.

Output: structured `GovernanceDecision` with kind, reason, classification, and optional approval request.

Allowed `GovernanceDecision.kind` values:

- `allow`.
- `deny`.
- `requires_approval`.

Boundary conditions:

- Workspace path checks resolve relative paths and `..`.
- Symlink resolution must not permit workspace escape.
- Governance never reports command execution timeout because tools have not run yet.

Errors:

- Policy evaluation errors are recorded as governance denial with a stable reason.

### 9.5 Approval Flow

Input: pending action and approval command.

Behavior: when governance returns `requires_approval`, core persists approval state and a resumable run snapshot, then stops with `RunStopReason.waiting_for_approval`.

CLI commands:

- `approve <run-id> <approval-id>`.
- `reject <run-id> <approval-id>`.

Core API:

- `approvePendingAction(runId, approvalId)`.
- `rejectPendingAction(runId, approvalId)`.

Public API decision: `approvalId` is the public required approval generation token. CLI, Web API, and WebUI must obtain it from `RunResult.approvalId` for a pending run and pass it back on approve/reject. They must not read `FileApprovalStore` private files or infer generation state from storage internals.

Persistence:

- Pending approval state is stored under `.harness/approvals/`.
- Resumable run snapshots are stored under `.harness/runs/<run-id>.json`.
- A snapshot contains `runId`, `approvalId`, `goal`, `round`, `context`, `pendingAction`, required `elapsedMs`, `retryState`, `traceId`, provider/config identifiers, a no-secret runtime config identity, and optional provider state.
- Runtime config identity covers canonical workspace root, enabled tools, test command, command timeout, max rounds, wall-clock budget, feedback retry policy, output limits, approval policy, canonical memory path, canonical trace path, provider type, and provider non-secret configuration such as scripted mock path or real provider base URL/model/timeout/credential reference.
- `credentialRef` is non-secret identity metadata and must remain available for runtime identity comparison.
- If a configured provider secret appears in pending executable approval state, including the approval action, reason, saved context, or resumable snapshot fields, V0 fails closed before persisting approval or snapshot state. It does not store the raw secret, does not persist an executable `[REDACTED]` replacement, does not attempt later credential substitution, and does not execute the pending action.
- Existing paths in runtime identity are canonicalized by resolving the nearest existing parent with realpath and appending the unresolved suffix. Relative scripted mock, memory, and trace paths are resolved from the canonical workspace root for direct `HarnessCore` composition.
- Approval resume validates the current runtime config identity before consuming the snapshot or executing the pending action.

Approved behavior:

- Approval resumes the same run from the pending action.
- Approval does not reset round count.
- Approval does not reset wall-clock budget accounting.
- Approval does not reset retry or no-progress state.
- The pending action executes at most once.
- The approved action is executed once and then normal feedback/context reinjection continues.
- The approval lifecycle separates exclusive claim, approval-record validation, snapshot load, snapshot generation validation, runtime identity validation, provider-state restore, snapshot consume, pending-action dispatch or rejection trace, post-consume approval-status persistence, continuation, and claim release.
- Errors before snapshot consume preserve the snapshot and pending approval state and do not execute the action.
- After snapshot consume, trace entries are the authoritative continuation or terminal evidence; approval-status persistence failures must not create a duplicate fatal terminal trace for the original run.
- A stale or duplicate approval request is a request-level error, not a fatal terminal event for the original run trace.
- A duplicate approve or reject after the original run already completed or rejected returns a structured request-level `approval_not_pending` error. It must not execute the tool again, append `fatal_error`, or return a new random `traceId`.
- If approval state is still pending but the snapshot is unavailable, approval resume returns a structured request-level `approval_snapshot_unavailable` error and leaves the existing approval state untouched.
- Ordinary exceptions and request-level approval errors must release the exclusive claim through the catch path. The crash tradeoff below applies only to hard process termination where cleanup code cannot run.
- If a hard process crash happens after the exclusive claim is acquired and before snapshot consume, the snapshot and pending approval remain stored, but the leftover claim may require explicit operator cleanup before retry.
- If a hard process crash happens after snapshot consume and before or during approved-action dispatch, V0 does not automatically replay the action in order to preserve at-most-once semantics.
- V0 does not implement claim leases, TTL, PID checks, or automatic stale-claim recovery.

Rejected behavior:

- Rejection records `approval_rejected` feedback and stops with `RunStopReason.rejected`.
- V0 does not implement roles, multi-level approval, or approval history beyond trace entries.

### 9.6 Feedback

Input: `ToolResult`, `GovernanceDecision`, parsed action, and run history fingerprints.

Behavior: classifies outcome, builds feedback observation, updates retry state, and detects no progress.

Output: `FeedbackResult` containing classification, severity, stable summary, retry recommendation, and context message.

Boundary conditions:

- Repeated same action/result fingerprints trigger `no_progress` after the configured threshold.
- Each independent `HarnessCore.run()` starts with a fresh retry state, even when the same `HarnessCore` instance is reused sequentially.
- Approval resume restores the pending run's persisted retry state instead of using state from a prior independent run.
- Fingerprints must exclude unstable fields such as timestamp, run id, duration, absolute temp paths, and trace entry id.
- Severity uses a fixed mapping: `pass` and `approval_required` are `info`; `test_failure`, `command_error`, `timeout`, `invalid_action`, and `no_progress` are `warning`; `guardrail_blocked`, `approval_rejected`, and `fatal_error` are `error`.

Errors:

- Feedback classifier must return a known classification for every normalized result.

### 9.7 Memory

Input: memory file path, project notes, checkpoint updates.

Behavior: reads/writes JSON storage and returns context snippets in fixed order.

Output: structured memory object and context messages.

Boundary conditions:

- Missing memory file initializes an empty memory object.
- Invalid memory JSON fails before entering the loop.
- Default memory path is `.harness/memory.json`.
- Agent tools cannot write `.harness/memory.json` directly.

Errors:

- Memory write failures are reported in `RunResult` and trace.

### 9.8 Configuration

Input: `harness.config.json`.

Behavior: validates schema and normalizes defaults before run.

Output: validated config object.

Input and output config types are distinct:

- `HarnessConfigInput`: raw parsed JSON where `memory.path` and `trace.path` may be omitted.
- `HarnessConfig`: normalized runtime config where paths are absolute and defaults are materialized.

Required fields:

- Workspace root.
- Enabled tools.
- Test command.
- Command timeout.
- Max rounds.
- Wall-clock budget.
- Feedback retry policy.
- Output limits for stdout, stderr, and file content excerpts.
- Approval policy.
- LLM provider type.
- Mock script path when using `ScriptedMockLLM`.
- Experimental real provider configuration references when using OpenAI-compatible Provider.
- Credential references, never raw keys.

Errors:

- Invalid config fails before entering agent loop.

Path rules:

- `workspaceRoot` is resolved relative to the config file directory.
- Explicit relative paths, including `llm.mockScriptPath`, `memory.path`, and `trace.path`, are resolved relative to the config file directory.
- If `memory` or `trace` is omitted, defaults are `<canonicalWorkspace>/.harness/memory.json` and `<canonicalWorkspace>/.harness/traces`.
- Explicit `memory.path` and `trace.path` values must resolve inside the workspace.
- Config loading performs runtime path normalization and containment checks for config-owned paths. Full tool path symlink escape checks remain part of governance.

Schema policy:

- All config objects are strict schemas. Unknown fields are rejected.
- Before schema parsing, the loader recursively rejects sensitive key names at any nesting level.
- Sensitive-key matching normalizes each object key by lowercasing and removing `_`, `-`, and `.` characters.
- Reject when the normalized key is exactly one of `apikey`, `token`, `secret`, or `password`.
- Do not reject keys merely because they contain one of those words as a substring; for example, `tokenLimit` is not rejected by this rule.
- Config extension requires an explicit schema update.

### 9.9 CLI

Input: command-line command and config path.

Behavior: calls `HarnessCore` and prints stable output for runs, demos, traces, config validation, provider checks, credential management, and approval decisions.

Commands:

- `run`.
- `demo`.
- `trace`.
- `config validate`.
- `provider check`.
- `provider credential set`.
- `provider credential status`.
- `provider credential clear`.
- `approve <run-id> <approval-id>`.
- `reject <run-id> <approval-id>`.

Exit codes:

- `0`: command succeeded.
- `1`: validation, test, feedback, or run failure.
- `2`: usage/configuration error.
- `3`: approval is required.
- `4`: dangerous action denied.

### 9.10 WebUI

Input: local browser interaction or deployed public mock-only demo access.

Behavior: calls the same `HarnessCore` API as CLI.

Output: displays run status, trace, feedback classification, stop reason, and approval-pending state. It can invoke minimal approve/reject actions for the currently displayed mock or local run.

Boundary conditions:

- Primarily runs locally.
- Must also support deployment as a single-instance, mock-only public demonstration service for course evaluation.
- Public deployment does not accept real provider credentials and does not run real LLM calls.
- Public deployment exposes only predefined mock scenarios.
- Public deployment uses an isolated disposable workspace.
- In public-demo mode, the application does not register real providers or any user-reachable code path that performs outbound network requests.
- Public deployment restricts command execution to an explicit allowlist.
- Public deployment does not accept arbitrary mock scripts, project paths, commands, or uploaded repositories.
- Approval demos use a managed session lifecycle: start scenario, read trace, approve pending run, reject pending run, and dispose workspace. The approval-flow demo must resume the same pending `runId` and `traceId`; it must not fake resume by starting a second independent run.
- No accounts.
- No project management.
- No multi-user collaboration.
- No SaaS backend.
- No independent business logic.
- No complex code editor.

## 10. Data Model

### 10.1 `AgentDecision`

- `round`: integer.
- `message`: assistant text.
- `action`: discriminated union of `done`, `call_tool`, or invalid action.
- `raw`: redacted provider response for trace-safe debugging.

`AgentDecision` uses the nested shape below:

```ts
type LlmOutput = {
  message: string;
  action: unknown;
  raw: unknown;
};

interface LLMProvider {
  next(input: LlmInput): Promise<LlmOutput>;
  snapshotState?(): unknown;
  restoreState?(state: unknown): void;
}

type AgentDecision = {
  round: number;
  message: string;
  action: Action;
  raw: unknown;
};
```

### 10.2 `Action`

- `type`: `done` or `call_tool`.
- `tool`: tool name for `call_tool`.
- `args`: structured arguments.

### 10.3 `GovernanceDecision`

- `kind`: `allow`, `deny`, or `requires_approval`.
- `classification`: stable classification such as `guardrail_blocked` or `approval_required`.
- `reason`: stable human-readable reason.
- `approvalRequest`: optional approval metadata.

### 10.4 `ToolResult`

- `tool`: tool name.
- `status`: `success`, `failure`, or `timeout`.
- `content`: file content or command summary.
- `stdout`: command stdout excerpt.
- `stderr`: command stderr excerpt.
- `exitCode`: process exit code when applicable.
- `durationMs`: execution duration.

### 10.5 `FeedbackResult`

- `classification`: known feedback classification.
- `severity`: `info`, `warning`, or `error`.
- `summary`: stable feedback summary.
- `retryRecommendation`: `continue`, `retry`, `stop`, or `wait_for_approval`.
- `contextMessage`: message injected into the next LLM round.
- `fingerprint`: stable action/result fingerprint excluding non-stable fields.

### 10.6 `TraceEntry`

- `round`.
- `decision`.
- `governanceDecision`.
- `toolResult`.
- `feedbackResult`.
- `approvalState`.
- `stopReason`.
- `timestamp`.

### 10.7 `MemoryStore`

- `project_notes`: array of structured notes with source and timestamp.
- `checkpoints`: array of run summaries with trace id and stop reason.

### 10.8 `RunStopReason`

- `completed`.
- `waiting_for_approval`.
- `rejected`.
- `no_progress`.
- `max_rounds`.
- `wall_clock_budget_exceeded`.
- `fatal_error`.

### 10.9 `RunResult`

- `runId`.
- `status`: `RunStatus`.
- `stopReason`.
- `rounds`.
- `traceId`.
- `finalMessage`.
- `summary`.
- `approvalId`: present when the run is waiting for human approval.

`RunStatus` values:

- `completed`.
- `stopped`.
- `waiting_for_approval`.
- `failed`.

Status mapping:

- `completed` maps to `stopReason = completed`.
- `waiting_for_approval` maps to `stopReason = waiting_for_approval`.
- `failed` maps to `stopReason = fatal_error`.
- `stopped` maps to `stopReason = rejected`, `no_progress`, `max_rounds`, or `wall_clock_budget_exceeded`.

### 10.10 `PendingRunSnapshot`

- `runId`.
- `approvalId`.
- `goal`.
- `round`.
- `context`.
- `pendingAction`.
- `elapsedMs`.
- `retryState`.
- `traceId`.
- `providerConfigRef`.
- `runtimeConfigIdentity`.
- `providerState`.

### 10.11 `RuntimeConfigIdentity`

- `workspaceRoot`.
- `enabledTools`.
- `testCommand`.
- `commandTimeoutMs`.
- `maxRounds`.
- `wallClockBudgetMs`.
- `feedbackRetryPolicy`.
- `outputLimits`.
- `approvalPolicy`.
- `memory.path`: canonical memory storage path.
- `trace.path`: canonical trace storage path.
- `llm`: provider type plus non-secret provider configuration.

For `scripted_mock`, `llm` includes the canonical mock script path. For `openai_compatible`, `llm` includes base URL, model, timeout, and `credentialRef`. `RuntimeConfigIdentity` never contains raw credentials; `credentialRef` is allowed because it is a non-secret lookup identifier and prevents approval resume from switching the run to a different configured credential.

## 11. Configuration File

`harness.config.json` is the declarative project configuration file. It contains:

- `workspaceRoot`.
- `enabledTools`.
- `testCommand`.
- `commandTimeoutMs`.
- `maxRounds`.
- `wallClockBudgetMs`.
- `feedbackRetryPolicy`.
- `outputLimits.stdoutChars`.
- `outputLimits.stderrChars`.
- `outputLimits.fileContentChars`.
- `approvalPolicy`.
- `llm.provider`.
- `llm.mockScriptPath`.
- `llm.baseUrl` (openai_compatible only).
- `llm.model` (openai_compatible only).
- `llm.credentialRef`.
- `llm.timeoutMs` (openai_compatible only).
- `memory.path`.
- `trace.path`.

Schema validation happens before entering the agent loop. Raw API keys must not appear in this file.

`memory` and `trace` may be omitted in raw input. After loading, normalized `HarnessConfig` always contains absolute `memory.path` and `trace.path` values.

Example:

```json
{
  "workspaceRoot": ".",
  "enabledTools": ["read_file", "write_file", "run_command", "run_tests"],
  "testCommand": "npm test",
  "commandTimeoutMs": 5000,
  "maxRounds": 8,
  "wallClockBudgetMs": 30000,
  "feedbackRetryPolicy": { "noProgressThreshold": 2 },
  "outputLimits": {
    "stdoutChars": 8000,
    "stderrChars": 8000,
    "fileContentChars": 16000
  },
  "approvalPolicy": { "requireApprovalCommands": ["npm publish"] },
  "llm": { "provider": "scripted_mock", "mockScriptPath": "examples/mock-script.json" },
  "memory": { "path": ".harness/memory.json" },
  "trace": { "path": ".harness/traces" }
}
```

## 12. Security and Credential Design

V0 is mock-first and does not require credentials for normal tests, CI, WebUI public demo, or mechanism demos.

### 12.1 Credential Threat Model

- Real API keys must not be committed to Git.
- Real API keys must not be hardcoded.
- Real API keys must not appear in logs, traces, terminal output, WebUI display, or `harness.config.json`.
- `.env` files are plaintext and process environments may be visible to local processes.

### 12.2 CredentialStore

V0 implements `CredentialStore` with:

- OS keychain adapter: required for V0 on the native target platform.
- Environment variable fallback: allowed for non-interactive or container scenarios.
- `.env` development fallback: allowed only with an explicit plaintext-risk warning.

CLI credential commands:

- `provider credential set`: hidden input; creates or updates a credential in the OS keychain.
- `provider credential status`: reports present/missing source and redacted metadata only.
- `provider credential clear`: removes the stored credential.

First-run behavior:

- When a real provider is selected but its credential is missing, an interactive CLI run offers hidden credential input through `CredentialStore`.
- In non-interactive mode, the run fails before the LLM call and prints the secure credential setup command without echoing any secret.

Configuration stores only `credentialRef`, never the raw key.

### 12.3 Provider Security

- CI uses `ScriptedMockLLM` and no real API key.
- Experimental real provider reads credentials through `CredentialStore`.
- Provider checks report presence or absence only, never the secret value.
- Trace redacts configured secret values, known secret fields, and `AgentDecision.raw`.

The experimental OpenAI-compatible Provider exists only to prove the LLM abstraction can connect to a real-style supplier. It supports single-turn non-streaming requests, fixed timeout, and basic error normalization. It does not provide production-grade retries, rate limiting, streaming, or multi-provider compatibility.

## 13. Non-functional Requirements

### 13.1 Performance

- Deterministic mock mechanism demos should complete within 30 seconds on a normal development machine.
- Command output stored in trace must be truncated to configured maximum lengths for stdout, stderr, and file content excerpts.
- Trace growth is bounded by max rounds and output truncation.

### 13.2 Security

- Workspace boundaries are enforced before file tools execute.
- Dangerous commands are denied or paused before command tools execute.
- Credentials are never written to config, trace, logs, terminal output, or WebUI.
- Protected `.harness/` runtime state cannot be modified by agent-requested `write_file`.

### 13.3 Usability

- All CLI commands have stable exit codes.
- Config validation failures are reported before the agent loop starts.
- WebUI displays run failure states and fatal errors as structured status, not only HTTP 500.
- Public WebUI demo runs in mock-only mode and requires no evaluator credential setup.
- Public WebUI demo cannot execute arbitrary user-provided commands, project paths, mock scripts, or uploaded repositories.

### 13.4 Observability

- Every state-changing round writes an incremental trace entry.
- Fatal errors still produce trace entries.
- Trace includes decision, governance result, tool result, feedback classification, approval state, and stop reason.
- Trace output is redacted before storage or display.

## 14. Distribution, Deployment, and README Requirements

V0 provides:

- CLI startup path.
- Local WebUI startup path.
- Public mock-only WebUI deployment path on Render using the Docker image.
- Single-file Windows x64 executable as the primary distribution artifact.
- Docker path for Linux x64 that can start CLI/WebUI from zero and support Render deployment from source.

Primary distribution is the single-file Windows x64 executable. Docker is an additional Linux runtime and Render deployment path built from source, not the primary distribution artifact.

README must document:

- Project introduction.
- Installation.
- Running CLI.
- Running WebUI.
- Distribution commands.
- Directory structure.
- Security boundaries and credential setup.
- Render deployment instructions and public mock-only WebUI URL.
- README must document the evaluator quick-start path, CLI command reference, demo scenarios, configuration fields, WebUI usage, API endpoints, and distribution.
- Direct third-party dependencies, their purposes, and licenses.
- Unsigned Windows binary warning, verification guidance, and safe first-run steps.
- Known platform and dependency limits.

## 15. CI Requirements

V0 provides both:

- `.github/workflows/ci.yml`.
- `.gitlab-ci.yml`.

Requirements:

- Every push runs offline unit tests.
- `.gitlab-ci.yml` includes a job named `unit-test`.
- Both CI definitions call the same npm scripts.
- CI runs deterministic mechanism demos.
- GitHub Actions includes a `windows-latest` job that builds the Windows x64 binary artifact.
- GitHub Actions runs offline tests, deterministic demos, Docker build, Windows x64 binary build, and artifact upload.
- `.gitlab-ci.yml` includes a job named `unit-test` that runs the same offline tests and deterministic demos.
- NJU GitLab shared runners do not support privileged Docker-in-Docker; Docker build is covered by GitHub Actions instead.
- Windows binary artifact production is covered by GitHub Actions.
- CI does not access real LLM APIs.
- CI does not require real credentials.
- CI/CD run URLs, commit hashes, artifact names, and final statuses are recorded in delivery documentation.

## 16. Testing Strategy

All core tests use `ScriptedMockLLM` and must pass without network access and without real LLM credentials.

### 16.1 Unit Tests

Unit tests cover:

- `LLMProvider` contract tests.
- Mock script consumption with input assertions.
- Action parsing.
- Tool dispatch.
- Workspace path boundary.
- Dangerous command classification.
- `GovernanceDecision` state.
- Approval state transitions.
- Feedback classification.
- Retry policy.
- No-progress detector.
- Memory JSON read/write.
- Config schema validation.
- CredentialStore behavior with test doubles.

### 16.2 Integration Tests

Integration tests run the complete loop with `ScriptedMockLLM` and verify:

- action -> governance -> tool -> feedback -> reinjection -> next decision -> explicit done -> stop reason.
- Dangerous actions do not reach tool execution.
- Mock input assertions fail if feedback is not reinjected.
- Repeated ineffective actions trigger no-progress termination.
- Approval-required actions stop, can be approved, then resume the same run.
- Approval rejection records feedback and stops.

### 16.3 Provider Tests

OpenAI-compatible Provider tests use mock HTTP transport only. They verify request conversion, response conversion, fixed timeout handling, and basic error normalization. CI does not call real LLM APIs.

### 16.4 Mechanism Demos

CLI demos must deterministically show:

- Guardrail blocking.
- Feedback-driven correction.
- No-progress termination.
- Minimal approval approve/reject flow.
- The main feedback mechanism.

### 16.5 WebUI Verification

WebUI verification checks that the UI calls the same `HarnessCore` API and displays run status, trace, feedback classification, stop reason, and approval-pending state in local and mock-only deployment mode.

## 17. Acceptance Criteria

V0 is accepted when:

- The repository contains `SPEC.md`, `PLAN.md`, `SPEC_PROCESS.md`, `AGENT_LOG.md`, README, source code, tests, CI config, and distribution instructions at final delivery.
- The harness core implements its own agent loop and does not depend on an existing agent framework's loop.
- `npm test` or the documented equivalent passes without network access and without real LLM credentials.
- Core mechanisms are testable with `ScriptedMockLLM`.
- `ScriptedMockLLM` input assertions prove that feedback was present in context before corrective actions are returned.
- CLI mechanism demos produce stable, repeatable outcomes.
- Dangerous actions are blocked or paused before tool execution.
- Governance does not depend on the LLM and does not execute tools.
- `GovernanceDecision.kind` is limited to `allow`, `deny`, and `requires_approval`.
- Command timeout is represented by `ToolResult.status = timeout` and `FeedbackResult.classification = timeout`.
- Run budget exits are represented by `RunStopReason.max_rounds` or `RunStopReason.wall_clock_budget_exceeded`.
- A passing test result is feedback; completion requires an explicit subsequent `done` action.
- `run_tests` executes only the configured `testCommand`; lint and typecheck may be included in that command but are not separate V0 sensors.
- Minimal approval flow supports approve, reject, and resume semantics.
- Governance outcomes are written as structured `GovernanceDecision` values into trace.
- Feedback classifications are deterministic and injected into the next loop context.
- No-progress termination is deterministic.
- Fingerprints exclude unstable fields such as timestamp and run id.
- `AgentDecision.raw` is redacted before trace storage.
- CLI and WebUI consume the same `HarnessCore` API and trace data.
- The WebUI supports local use and deployed public mock-only deployment.
- Credential management supports OS keychain set, status, update, and clear flows; config stores only `credentialRef`.
- OpenAI-compatible Provider protocol conversion is tested through mock HTTP transport.
- GitHub Actions and GitLab CI both call the same offline npm scripts, and GitLab includes `unit-test`.
- The final GitHub Actions and NJU GitLab CI runs pass.
- CI/CD run URLs, commit hashes, artifact names, and final statuses are recorded.
- The primary distribution is a tested single-file Windows x64 executable.
- Docker is an additional Linux runtime and Render deployment path, not the primary distribution artifact.
- README contains the public WebUI URL and evaluator quick-start guide.
- README lists direct third-party dependencies, purposes, and licenses.
- `REFLECTION.md` exists as a 1500-2500 Chinese-character student-authored report; the development agent may create only its skeleton and prompts.
- Capabilities listed as non-goals are not V0 acceptance criteria.

## 18. Risks

- Scope creep from real provider work could distract from deterministic harness mechanisms. Mitigation: keep real provider experimental and CI-offline.
- Credential-store integration could become platform-specific. Mitigation: require OS keychain support for the native Windows x64 target and keep environment/`.env` fallbacks for container and development paths.
- WebUI could expand into a product surface. Mitigation: keep it a thin local and mock-only deployed visualization shell over `HarnessCore`.
- Feedback classification could become vague. Mitigation: require stable classifications, stable summaries, input-asserting mock scripts, and deterministic tests.
- Governance could become entangled with tool execution. Mitigation: keep governance as pure policy judgment and approval state transition.
- Memory could drift into RAG. Mitigation: restrict memory to local JSON `project_notes` and `checkpoints`.

## 19. Process and Cold-start Validation

After this SPEC is approved, `writing-plans` will produce `PLAN.md`. Implementation must not start before both `SPEC.md` and `PLAN.md` are complete and approved.

Before formal implementation, a different fresh agent must attempt 1-2 tasks using only `SPEC.md` and `PLAN.md`, without prior conversation history or memory. Any confusion, wrong interpretation, or blocked progress must be recorded in `SPEC_PROCESS.md` and used to revise the spec or plan before implementation proceeds.
