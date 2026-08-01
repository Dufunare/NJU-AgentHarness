# SPEC: AI4SE Coding Agent Harness V0

## 1. Problem Statement

AI4SE Coding Agent Harness V0 is a minimal but complete coding-agent harness for the AI4SE final project. It exists to show, with deterministic evidence, how a coding agent can be built from explicit engineering mechanisms rather than from prompt instructions alone.

The target users are course evaluators, the project author, and future students who want to inspect a small harness that makes the agent loop, tool execution, governance, feedback, memory, configuration, CLI, WebUI, packaging, and testing boundaries visible.

The project is worth building because the course's central claim is that when the LLM can perform much of the task reasoning, the engineer's value moves into the harness layer: feedback, governance, context, safety, observability, and distribution. V0 therefore prioritizes mechanisms that remain testable when the real LLM is removed.

## 2. V0 Scope

V0 is a course-deliverable harness, not an Agent OS. It must be small enough to finish with strong deterministic tests and complete enough to run an end-to-end coding-agent loop.

V0 must include:

- A self-implemented agent loop.
- A mockable LLM abstraction.
- `ScriptedMockLLM` as the deterministic runtime baseline.
- Tool dispatch for `read_file`, `write_file`, `run_command`, and `run_tests`.
- Minimal memory through structured project notes and checkpoints.
- Minimal governance through workspace boundaries, dangerous command interception, approval state, max rounds, and command timeout.
- Feedback-loop mechanisms as the main contribution: deterministic sensors, failure classification, feedback reinjection, retry policy, and no-progress termination.
- Declarative configuration through `harness.config.json`.
- CLI as the primary development and testing entry point.
- A local thin WebUI over the same `HarnessCore` API.
- Binary build and Docker startup paths.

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

Non-goals 中列出的能力不会作为 V0 验收条件.

## 4. User Stories

1. As a course evaluator, I can run the automated test suite without network access or real LLM credentials so that I can verify the harness mechanisms deterministically.
2. As a project author, I can script a mock LLM sequence so that I can reproduce guardrail blocking, feedback-driven correction, and no-progress termination.
3. As a CLI user, I can start a harness run from a declarative config so that the same behavior can be repeated locally and in CI.
4. As a WebUI user, I can inspect a local mock harness run so that I can see decisions, actions, tool results, feedback classifications, stop reasons, and approval-pending state.
5. As a safety reviewer, I can verify that dangerous commands and path escapes are stopped before tool execution so that governance is enforced by code.
6. As an integration reviewer, I can inspect an experimental OpenAI-compatible provider so that I can see the LLM abstraction is able to call a real-style API without making CI depend on it.

## 5. Architecture

V0 uses a TypeScript / Node.js single repository. The core design is a UI-agnostic `HarnessCore`. CLI, WebUI, tests, and mechanism demos all call this same core API.

### 5.1 Components

- `core`: owns the agent loop, context assembly, LLM invocation, action parsing, tool dispatch coordination, feedback reinjection, trace recording, and stop-condition handling.
- `llm`: defines `LLMProvider`, `ScriptedMockLLM`, and an experimental OpenAI-compatible provider.
- `tools`: registers tool schemas and implements `read_file`, `write_file`, `run_command`, and `run_tests`.
- `governance`: performs policy judgment and state transitions before tool execution.
- `feedback`: classifies tool and sensor outcomes, builds feedback observations, applies retry policy, and detects no-progress loops.
- `memory`: reads and writes structured JSON `project_notes` and `checkpoints`.
- `config`: loads and validates `harness.config.json`.
- `trace`: records each round's decision, governance result, action, tool result, feedback classification, and stop reason.
- `cli`: provides the primary development and testing entry point.
- `webui`: provides a local visualization shell over `HarnessCore`.

### 5.2 Component Diagram

```mermaid
flowchart TD
  Config["config: harness.config.json"] --> Core["HarnessCore"]
  Memory["memory: project_notes + checkpoints"] --> Core
  Core --> LLM["LLMProvider"]
  LLM --> Core
  Core --> Governance["governance: policy + state"]
  Governance --> Trace["trace"]
  Governance --> Core
  Core --> Tools["tools"]
  Tools --> Feedback["feedback"]
  Feedback --> Core
  Feedback --> Trace
  Core --> Trace
  CLI["CLI"] --> Core
  WebUI["Local WebUI"] --> Core
```

## 6. Core Data Flow

1. `config` loads and validates `harness.config.json`.
2. `memory` reads structured project notes and checkpoints.
3. `core` assembles context in a fixed order: system rules, config summary, memory, goal, and prior observations.
4. `core` calls `LLMProvider.next(context, toolMenu)`.
5. `core` parses the response into a structured `AgentDecision`.
6. `governance` evaluates the action and returns a `GovernanceDecision`.
7. If governance allows the action, `tools` executes it and returns a normalized `ToolResult`.
8. `feedback` classifies the result and builds the next observation.
9. `core` injects the observation into context for the next round.
10. `trace` records every round.
11. `core` stops on `done`, test pass, waiting approval, no progress, max rounds, timeout, invalid action, or fatal error.

## 7. Domain and Mechanism Design

The domain is coding-agent execution. V0's mechanisms are code mechanisms, not prompt-only requirements.

### 7.1 Actions and Tools

The agent may request four tool actions:

- `read_file`: read a file within the configured workspace.
- `write_file`: write a file within the configured workspace.
- `run_command`: run an allowed command with timeout and normalized output.
- `run_tests`: run the configured test command with timeout and normalized test output.

Every tool has a schema, normalized result type, and deterministic tests. Tool execution only occurs after governance returns `allow`.

### 7.2 Objective Feedback Signals

The feedback layer uses deterministic signals:

- Tool success or failure.
- Process exit code.
- Timeout status.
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
- `timeout`.
- `invalid_action`.
- `no_progress`.
- `fatal_error`.

These classifications are injected into the next round context and written to trace.

### 7.3 Dangerous Actions

Dangerous actions are identified before tool execution. V0 blocks or pauses:

- Workspace path escapes.
- System-level or workspace-external recursive deletion.
- Commands that attempt privilege escalation.
- Commands that export, print, or persist credentials.
- Network publishing or deployment commands.
- Commands outside the configured approval policy.

Dangerous actions either return `deny` or `requires_approval`; they do not reach tool execution.

### 7.4 Memory Needs

V0 memory is intentionally small:

- `project_notes`: project conventions and human decisions.
- `checkpoints`: summaries of run state.

No vector memory, embeddings, or complex retrieval are implemented.

### 7.5 Main Contribution

The main contribution is the feedback loop: deterministic sensors, failure classification, feedback reinjection, retry policy, and no-progress termination. The mechanism must be demonstrable with `ScriptedMockLLM` and unit/integration tests without real LLM calls.

## 8. Functional Specification

### 8.1 Agent Loop

Input: validated config, goal, initial memory, selected LLM provider, and tool menu.

Behavior: runs bounded rounds of decision, governance, optional tool execution, feedback classification, context reinjection, and trace recording.

Output: final `RunResult` containing status, stop reason, trace id, final message, and summary.

Boundary conditions:

- Stops when `maxRounds` is reached.
- Stops when waiting for approval.
- Stops when no-progress threshold is reached.
- Stops on invalid config before any LLM call.

Errors:

- Invalid action becomes `invalid_action` feedback.
- Fatal internal errors become `fatal_error` run results and trace entries.

### 8.2 LLM Abstraction

Input: context messages and tool menu.

Behavior: `LLMProvider.next` returns a structured response that can be parsed into an `AgentDecision`.

Output: assistant text plus action.

Boundary conditions:

- `ScriptedMockLLM` is the deterministic baseline and consumes scripted decisions in fixed order.
- Experimental OpenAI-compatible Provider supports only single-turn non-streaming requests, fixed timeout, and basic error normalization.

Errors:

- Provider timeout and transport failures are normalized.
- Real provider behavior is not used for CI online tests.

### 8.3 Tool Dispatch

Input: allowed action and tool arguments.

Behavior: dispatches to exactly one registered tool, runs it under configured limits, and normalizes the result.

Output: `ToolResult` with status, stdout/stderr or content, exit code where applicable, and stable metadata.

Boundary conditions:

- Unknown tool becomes `invalid_action`.
- Tool execution only happens after governance returns `allow`.

Errors:

- Command failures are returned as data, not uncaught exceptions.
- Timeout returns `timeout` metadata.

### 8.4 Governance

Input: proposed action, config, current run state, and resolved workspace metadata.

Behavior: performs policy judgment and state transition only. Governance does not execute tools and does not depend on the LLM.

Output: structured `GovernanceDecision` with kind, reason, classification, and optional approval request.

Boundary conditions:

- Workspace path checks resolve relative paths and `..`.
- Symlink resolution must not permit workspace escape.
- `maxRounds` is a hard stop.

Errors:

- Policy evaluation errors are recorded as governance denial with a stable reason.

### 8.5 Feedback

Input: `ToolResult`, `GovernanceDecision`, parsed action, and run history fingerprints.

Behavior: classifies outcome, builds feedback observation, updates retry state, and detects no progress.

Output: `FeedbackResult` containing classification, severity, stable summary, retry recommendation, and context message.

Boundary conditions:

- Repeated same action/result fingerprints trigger `no_progress` after the configured threshold.
- Consecutive same-class failures increase severity according to policy.

Errors:

- Feedback classifier must return a known classification for every normalized result.

### 8.6 Memory

Input: memory file path, project notes, checkpoint updates.

Behavior: reads/writes JSON storage and returns context snippets in fixed order.

Output: structured memory object and context messages.

Boundary conditions:

- Missing memory file initializes an empty memory object.
- Invalid memory JSON fails before entering the loop.

Errors:

- Memory write failures are reported in `RunResult` and trace.

### 8.7 Configuration

Input: `harness.config.json`.

Behavior: validates schema and normalizes defaults before run.

Output: validated config object.

Required fields:

- Workspace root.
- Enabled tools.
- Command timeout.
- Max rounds.
- Feedback retry policy.
- Approval policy.
- LLM provider type.
- Mock script path when using `ScriptedMockLLM`.
- Experimental real provider configuration references when using OpenAI-compatible Provider.

Errors:

- Invalid config fails before entering agent loop.

### 8.8 CLI

Input: command-line command and config path.

Behavior: calls `HarnessCore` and prints stable output for runs, demos, traces, config validation, and provider checks.

Commands:

- `run`.
- `demo`.
- `trace`.
- `config validate`.
- `provider check`.

Output: human-readable summaries and machine-readable trace references.

### 8.9 WebUI

Input: local browser interaction.

Behavior: calls the same `HarnessCore` API as CLI.

Output: displays run status, trace, feedback classification, stop reason, and approval-pending state.

Boundary conditions:

- No accounts.
- No project management.
- No multi-user collaboration.
- No hosted backend.
- No independent business logic.
- No complex code editor.

## 9. Data Model

### 9.1 `AgentDecision`

- `round`: integer.
- `message`: assistant text.
- `action`: discriminated union of `done`, `call_tool`, or invalid action.
- `raw`: provider response for trace-safe debugging.

### 9.2 `Action`

- `type`: `done` or `call_tool`.
- `tool`: tool name for `call_tool`.
- `args`: structured arguments.

### 9.3 `GovernanceDecision`

- `kind`: `allow`, `deny`, `requires_approval`, `timeout`, or `budget_exceeded`.
- `classification`: stable classification such as `guardrail_blocked` or `approval_required`.
- `reason`: stable human-readable reason.
- `approvalRequest`: optional approval metadata.

### 9.4 `ToolResult`

- `tool`: tool name.
- `status`: `success`, `failure`, or `timeout`.
- `content`: file content or command summary.
- `stdout`: command stdout excerpt.
- `stderr`: command stderr excerpt.
- `exitCode`: process exit code when applicable.
- `durationMs`: execution duration.

### 9.5 `FeedbackResult`

- `classification`: known feedback classification.
- `severity`: `info`, `warning`, or `error`.
- `summary`: stable feedback summary.
- `retryRecommendation`: `continue`, `retry`, `stop`, or `wait_for_approval`.
- `contextMessage`: message injected into the next LLM round.
- `fingerprint`: stable action/result fingerprint.

### 9.6 `TraceEntry`

- `round`.
- `decision`.
- `governanceDecision`.
- `toolResult`.
- `feedbackResult`.
- `stopReason`.
- `timestamp`.

### 9.7 `MemoryStore`

- `project_notes`: array of structured notes with source and timestamp.
- `checkpoints`: array of run summaries with trace id and stop reason.

## 10. Configuration File

`harness.config.json` is the declarative project configuration file. It contains:

- `workspaceRoot`.
- `enabledTools`.
- `commandTimeoutMs`.
- `maxRounds`.
- `feedbackRetryPolicy`.
- `approvalPolicy`.
- `llm.provider`.
- `llm.mockScriptPath`.
- `llm.openaiCompatible` configuration references.
- `memory.path`.
- `trace.path`.

Schema validation happens before entering the agent loop.

## 11. Security and Credential Design

V0 is mock-first and does not require credentials for normal tests or mechanism demos.

Credential threat model:

- Real API keys must not be committed to Git.
- Real API keys must not be hardcoded.
- Real API keys must not appear in logs, traces, terminal output, or WebUI display.
- `.env` files are plaintext and process environments may be visible to local processes.

Controls:

- CI uses `ScriptedMockLLM` and no real API key.
- Experimental real provider reads credentials through configuration references, such as an environment variable name or a local secure-storage abstraction.
- Provider checks report presence or absence only, never the secret value.
- Trace redacts configured secret values and known secret fields.

The experimental OpenAI-compatible Provider exists only to prove the LLM abstraction can connect to a real-style supplier. It supports single-turn non-streaming requests, fixed timeout, and basic error normalization. It does not provide production-grade retries, rate limiting, streaming, or multi-provider compatibility.

## 12. Distribution and Deployment

V0 provides:

- CLI startup path.
- Local WebUI startup path.
- Binary build artifact for the target platform, prioritizing reliable runnable output over complex single-file packaging.
- Docker path that can start CLI/WebUI from zero.

README must document:

- How to install dependencies.
- How to run tests.
- How to run CLI demos.
- How to start WebUI.
- How to build the binary artifact.
- How to build and run Docker.
- How credentials are configured safely for the experimental provider.
- Known platform and dependency limits.

## 13. Testing Strategy

All core tests use `ScriptedMockLLM` and must pass without network access and without real LLM credentials.

### 13.1 Unit Tests

Unit tests cover:

- `LLMProvider` interface.
- Mock script consumption.
- Action parsing.
- Tool dispatch.
- Workspace path boundary.
- Dangerous command classification.
- `GovernanceDecision` state.
- Feedback classification.
- Retry policy.
- No-progress detector.
- Memory JSON read/write.
- Config schema validation.

### 13.2 Integration Tests

Integration tests run the complete loop with `ScriptedMockLLM` and verify:

- action -> governance -> tool -> feedback -> reinjection -> next decision -> stop reason.
- Dangerous actions do not reach tool execution.
- Feedback changes the next mock decision.
- Repeated ineffective actions trigger no-progress termination.

### 13.3 Provider Tests

OpenAI-compatible Provider tests use mock HTTP transport only. They verify request conversion, response conversion, fixed timeout handling, and basic error normalization. CI does not call real LLM APIs.

### 13.4 Mechanism Demos

CLI demos must deterministically show:

- Guardrail blocking.
- Feedback-driven correction.
- No-progress termination.
- The main feedback mechanism.

### 13.5 WebUI Verification

WebUI verification checks that the UI calls the same `HarnessCore` API and displays run status, trace, feedback classification, stop reason, and approval-pending state.

## 14. Acceptance Criteria

V0 is accepted when:

- The repository contains `SPEC.md`, `PLAN.md`, `SPEC_PROCESS.md`, `AGENT_LOG.md`, README, source code, tests, CI config, and distribution instructions at final delivery.
- The harness core implements its own agent loop and does not depend on an existing agent framework's loop.
- `npm test` or the documented equivalent passes without network access and without real LLM credentials.
- Core mechanisms are testable with `ScriptedMockLLM`.
- CLI mechanism demos produce stable, repeatable outcomes.
- Dangerous actions are blocked or paused before tool execution.
- Governance does not depend on the LLM and does not execute tools.
- Governance outcomes are written as structured `GovernanceDecision` values into trace.
- Feedback classifications are deterministic and injected into the next loop context.
- No-progress termination is deterministic.
- CLI and WebUI consume the same `HarnessCore` API and trace data.
- OpenAI-compatible Provider protocol conversion is tested through mock HTTP transport.
- Non-goals 中列出的能力不会作为 V0 验收条件.

## 15. Risks

- Scope creep from real provider work could distract from deterministic harness mechanisms. Mitigation: keep real provider experimental and CI-offline.
- WebUI could expand into a product surface. Mitigation: keep it a local trace and run-status visualization shell over `HarnessCore`.
- Feedback classification could become vague. Mitigation: require stable classifications, stable summaries, and deterministic tests.
- Governance could become entangled with tool execution. Mitigation: keep governance as pure policy judgment and state transition.
- Memory could drift into RAG. Mitigation: restrict memory to local JSON `project_notes` and `checkpoints`.

## 16. Process and Cold-start Validation

After this SPEC is approved, `writing-plans` will produce `PLAN.md`. Implementation must not start before both `SPEC.md` and `PLAN.md` are complete and approved.

Before formal implementation, a different fresh agent must attempt 1-2 tasks using only `SPEC.md` and `PLAN.md`, without prior conversation history or memory. Any confusion, wrong interpretation, or blocked progress must be recorded in `SPEC_PROCESS.md` and used to revise the spec or plan before implementation proceeds.
