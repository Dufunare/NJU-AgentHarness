# SPEC_PROCESS

This document records how the project spec and plan are generated through Superpowers brainstorming and planning.

## Source Materials

- `docs/reference/general demand.md`
- `docs/reference/AI4SE_Final_Project_A_Coding_Agent_Harness.md`
- `docs/reference/Agent 的一生 · 一段伪代码看懂全过程.html`

## Initial Understanding

The project is AI4SE final project A: Coding Agent Harness. The complete requirement is the general course requirements plus the harness-specific requirements.

V0 must be small enough to finish with strong deterministic tests, but complete enough to demonstrate a real harness:

- Own agent loop, not a wrapper around an existing agent framework.
- Injectable LLM abstraction with Scripted Mock LLM.
- Tool dispatch for coding operations.
- Deterministic feedback loop as the main contribution.
- Minimal governance, memory, and declarative configuration.
- CLI, thin WebUI, binary build, and Docker startup.

## Brainstorming Log

### Iteration 1 - Scope Freeze

Human decision: freeze V0 as a minimal course-deliverable harness, with feedback loop as the focus and full Agent OS features out of scope.

Accepted by agent: yes.

Reason: the course values engineered mechanisms that remain testable after removing the real LLM. A focused feedback-loop harness better satisfies that than a broad but shallow agent platform.

### Iteration 2 - Repository Initialization

Observation: Git repository already existed on `main`, with `origin/main` configured.

Decision: do not run `git init`; record the existing initialized state instead.

Reason: rerunning initialization is unnecessary, and the user asked to avoid irreversible operations.

### Iteration 3 - Reference Material Registration

Observation: source materials already existed under `Docs/reference/`.

Decision: normalize the directory to `docs/reference/`.

Reason: the user explicitly requested `docs/reference/`; the operation preserves files and only aligns naming.

### Iteration 4 - Technology Stack

Question: should V0 use TypeScript / Node.js?

Human answer: TypeScript / Node.js is acceptable.

Decision: use TypeScript / Node.js as the planned V0 stack.

Reason: one language can cover the harness core, CLI, thin WebUI, Scripted Mock LLM tests, JSON declarative configuration, binary packaging, and Docker startup without broadening the implementation surface.

### Iteration 5 - LLM Provider Boundary

Question: what should V0 require for real LLM integration?

Human answer: `ScriptedMockLLM` is the deterministic runtime baseline. All core mechanisms, automated tests, and mechanism demos must avoid network and real models. An experimental OpenAI-compatible provider may exist only to prove the LLM abstraction can connect to a real supplier.

Decision: V0 will be mock-first and CI-offline. The OpenAI-compatible provider will be intentionally thin: single-turn non-streaming request, fixed timeout, and basic error normalization. It will not include production-grade retry, rate limiting, streaming, or multi-provider compatibility.

Reason: this preserves the course's core requirement that mechanisms remain deterministic and testable after removing real LLM behavior, while still demonstrating that the abstraction is not mock-only.

### Iteration 6 - Thin WebUI Boundary

Question: how much should the required WebUI do in V0?

Human answer: accept the recommended local observation and demo interface.

Decision: V0 WebUI will run locally and focus on inspecting a mock harness run. It will show round trace, action, tool result, feedback classification, stop reason, and approval-pending state. It may start one scripted demo run, but will not become a full project-management interface.

Reason: the UI requirement is real, but the project's main scoring depth is deterministic harness behavior. A thin observability UI demonstrates the mechanisms without competing with them.

### Iteration 7 - Approach Selection

Options presented:

- Feedback-loop-first minimal modular harness.
- CLI-first harness with WebUI reading trace files.
- WebUI-driven harness demo.

Human answer: confirm the feedback-loop-first minimal modular harness.

Human modification: absorb one feature from the CLI-first option. CLI remains the primary development and testing entry point; WebUI is a thin visualization shell over the same core API, not a trace-file reader.

Decision: V0 will use a UI-agnostic core harness API consumed by CLI, WebUI, tests, and scripted mechanism demos.

Reason: this keeps the feedback-loop mechanisms central while still making the WebUI honest: it observes the same runtime path rather than replaying stale artifacts.

### Iteration 8 - Architecture Boundary Approval

Design section presented: TypeScript / Node.js single repository with a UI-agnostic `HarnessCore`; CLI, WebUI, tests, and mechanism demos consume the same core API. Core modules are `core`, `llm`, `tools`, `governance`, `feedback`, `memory`, `config`, `trace`, `cli`, and `webui`.

Human answer: confirmed.

Decision: architecture and module boundary section is approved for `SPEC.md`.

### Iteration 9 - Core Data Flow and Feedback Approval

Design section presented: run flow from config and context assembly through LLM decision, governance, tool execution, feedback classification, context reinjection, trace recording, and stop conditions.

Human answer: confirmed.

Decision: core data flow and feedback-loop section is approved for `SPEC.md`.

### Iteration 10 - Governance Approval and Refinement

Design section presented: governance, security, and approval state. Governance produces structured outcomes for allowed, denied, approval-pending, timeout, and budget-exceeded actions.

Human answer: confirmed with refinement.

Human refinement: Governance only performs policy judgment and state transition; it does not execute tools and does not depend on the LLM. All governance outcomes must be expressed as structured `GovernanceDecision` values and written into trace as the single source for CLI, WebUI, and tests.

Decision: governance section is approved for `SPEC.md` with the human refinement included.

### Iteration 11 - Configuration, Memory, Interfaces, and Delivery Approval

Design section presented: configuration, memory, CLI, WebUI, mechanism demos, binary build, Docker, CI, and future-work boundary.

Human answer: requested a confirmation version and approved that version.

Human refinements:

- `harness.config.json` is the declarative project configuration file.
- Config contains workspace root, enabled tools, command timeout, max rounds, feedback retry policy, approval policy, LLM provider type, mock script path, and experimental real provider configuration references.
- Config schema validation happens before entering the agent loop.
- Memory is local JSON storage only, with `project_notes` and `checkpoints`, injected into context in fixed order.
- CLI is the primary development and testing entry point: `run`, `demo`, `trace`, `config validate`, and `provider check`.
- Mechanism demos are CLI-first and cover guardrail blocking, feedback-driven correction, no-progress termination, and the main feedback mechanism.
- WebUI is a local thin shell over the same `HarnessCore` API and has no independent business logic.
- Binary delivery initially prioritized a runnable target-platform build artifact. This was superseded by the later SPEC/PLAN consistency revision requiring a tested single-file Windows x64 executable.
- Docker provides a from-zero path to start CLI/WebUI.
- CI runs only offline tests and build checks with Mock LLM; no real LLM API calls.
- Replace the previous out-of-scope appendix framing with a V0 `Scope Boundary`: MCP, Skill, multi-agent, parallel scheduling, vector memory, complex RAG, cross-project global registry, full Agent OS, and production-grade real provider management are excluded from V0.

Decision: configuration, memory, interface, WebUI, distribution, CI, and scope-boundary section is approved for `SPEC.md`.

### Iteration 12 - Testing and Acceptance Approval

Design section presented: deterministic unit tests, integration tests, provider tests with mock HTTP transport, CLI mechanism demos, WebUI verification, objective acceptance criteria, and SPEC writing rules.

Human answer: confirmed with wording refinement.

Human refinement: in `SPEC.md`, phrase the non-goal acceptance boundary as "Non-goals 中列出的能力不会作为 V0 验收条件."

Decision: testing, acceptance, and SPEC-writing section is approved for `SPEC.md`.

## AI Suggestions Accepted

- Treat feedback loop as the V0 main contribution and keep other dimensions minimal.
- Treat MCP, Skill, multi-agent orchestration, vector memory, complex RAG, and full Agent OS as V0 non-goals.
- Keep Scripted Mock LLM as a first-class acceptance mechanism, not an afterthought.

## AI Suggestions Rejected Or Deferred

- No implementation scaffolding before design approval.
- No implementation plan before `SPEC.md` is reviewed and approved.
- No visual companion was offered yet because no visual design decision has become necessary.

## Open Brainstorming Questions

Question 1 resolved: TypeScript / Node.js is approved.

Question 2 resolved: ScriptedMockLLM is the deterministic baseline; OpenAI-compatible provider is experimental and tested via mock HTTP transport.

Question 3 resolved: WebUI is a local observation and mechanism-demo interface only.

## Planned SPEC Self-Review Checklist

- No placeholder markers in final `SPEC.md`.
- No ambiguous acceptance criteria.
- No unresolved choices hidden inside prose.
- No V0 requirements for MCP, Skills, multi-agent orchestration, vector memory, complex RAG, or full Agent OS.
- Every core mechanism must be testable with Scripted Mock LLM and no network.

## Review Revision Log

### Revision 1 - Blocking Review Items

Human review decision: do not confirm the first `SPEC.md`; revise it before moving to `writing-plans`.

Accepted changes:

- Add concrete credential management: `CredentialStore`, OS keychain adapter, environment fallback, `.env` development fallback, hidden set, status, update, and clear flows.
- Config may store only `credentialRef`, never raw keys.
- WebUI remains thin but must support temporary public mock-only deployment for course evaluation.
- Add minimal approval closure: `approve <run-id>`, `reject <run-id>`, `approvePendingAction()`, and `rejectPendingAction()`.
- Restrict `GovernanceDecision.kind` to `allow`, `deny`, and `requires_approval`.
- Move command timeout to `ToolResult.status = timeout` and feedback classification.
- Move run budget exits to `RunStopReason.max_rounds` and `RunStopReason.wall_clock_budget_exceeded`.
- Clarify that passing tests are feedback only; explicit subsequent `done` is required for completion.
- Require `ScriptedMockLLM` input assertions so feedback reinjection is tested rather than assumed.
- Add non-functional requirements for performance, security, usability, and observability.
- Add concrete technology choices and targets: Node.js 22 LTS, TypeScript strict mode, Vitest, Zod, Commander, Fastify, Vite/React, Open Design UI guidance, Windows x64 native artifact, Linux x64 container, and mock-only public WebUI deployment.
- Add dual CI requirements for GitHub Actions and GitLab CI, including GitLab `unit-test`.
- Rewrite non-goal acceptance wording in English.
- Specify fingerprint stability, raw response redaction, protected `.harness/` state, and README final content requirements.

Self-review after revision:

- The revised `SPEC.md` separates governance decisions from tool timeout and run-budget stop reasons.
- The revised `SPEC.md` requires explicit `done` after pass feedback.
- The revised `SPEC.md` makes `ScriptedMockLLM` fail when expected feedback is missing from context.
- The revised `SPEC.md` includes concrete NFRs, technology choices, deployment target, CI targets, and credential flows.
- No harness implementation code was created during this revision.

### Revision 2 - Final Review Fixes

Human review decision: three small issues remained before formal confirmation.

Accepted changes:

- Treat `invalid_action` as reinjected feedback, not an immediate stop reason; remove it from `RunStopReason`.
- Add first-run credential onboarding: interactive hidden input through `CredentialStore`, and non-interactive pre-LLM failure with a safe setup command.
- Harden public mock-only WebUI deployment: predefined scenarios only, isolated disposable workspace, no real-provider registration or user-reachable outbound-network code paths, command allowlist, and no arbitrary scripts, paths, commands, or uploaded repositories.
- Change packaging wording so the exact utility is selected in `PLAN.md`, while the SPEC-level requirement remains a tested Windows x64 runnable artifact.

## PLAN Generation

Human decision: revised `SPEC.md` is approved.

Action: generated `PLAN.md` using `superpowers:writing-plans`.

Plan summary:

- 16 TDD tasks.
- Each task lists files, interfaces, failing tests, verification commands, and commit commands.
- The plan preserves V0 non-goals and stops before implementation.
- Cold-start validation remains the next required process gate before any harness implementation.

## SPEC/PLAN Consistency Revision

Human review decision: most PLAN problems were implementation-plan quality issues, but several SPEC fields and acceptance criteria needed a small revision.

Accepted SPEC changes:

- Add `testCommand` and `outputLimits` to required configuration.
- Define `run_tests` as an explicit tool action that executes only `config.testCommand`.
- Require a tested single-file Windows x64 executable as the primary distribution.
- Define Docker as an additional Linux runtime and Render deployment path built from source.
- Add final delivery acceptance items for `REFLECTION.md`, passing final CI/CD runs, CI/CD evidence, public WebUI URL, and dependency/license documentation.
- Replace infrastructure-level outbound-network wording with code-testable public-demo restrictions.
- Add a formal `RunResult` data model.

Accepted PLAN changes:

- Move cold-start validation before formal Task 1.
- Reorganize the plan into 13 mechanism-focused implementation tasks.
- Require real shared-core behavior in CLI, demos, WebUI, Docker, and CI checks rather than declared names or fixed strings.
- Include task-level checks for `testCommand`, `outputLimits`, `ProcessResultSensor`, stable no-progress fingerprints, protected `.harness/`, symlink escape handling, credential fallback behavior, public-demo restrictions, Windows binary smoke tests, Docker health checks, and delivery evidence.

Process state: after this revision, perform a SPEC/PLAN consistency review. If accepted, proceed to cold-start validation only; do not begin harness implementation yet.

## Contract and Cold-start Readiness Revision

Human review decision: SPEC is conditionally accepted after four narrow fixes; PLAN still requires contract, dependency, build-path, and delivery-gate corrections before cold-start validation.

Accepted SPEC changes:

- Preserve nested `AgentDecision` and define the provider/parser sequence as `LLMProvider.next -> LlmOutput -> parseAgentResponse -> AgentDecision`.
- Define `RunResult.status` values and the mapping from each status to allowed `RunStopReason` values.
- Add `PendingRunSnapshot` so `approve <run-id>` can resume a run from a new process.
- Describe WebUI as primarily observational with minimal approve/reject controls.

Accepted PLAN changes:

- `ScriptedMockLLM` returns raw `LlmOutput`, and both mock and real provider outputs go through the same parser.
- Parser handles unknown tools, disabled tools, and strict argument schema errors as `invalid_action`.
- ToolRegistry dispatch accepts only validated `call_tool` actions and returns only `ToolResult`.
- `run_tests` uses strict empty args and only executes configured `testCommand`.
- Core interfaces now define LLM, tool registry, governance, feedback, memory, trace, approval, and run snapshot dependencies.
- Cold-start validation now attempts dependency-ready early tasks in a fresh different-type agent/session without history or extra oral explanation.
- PLAN now includes dependency mapping, worktree/PR mapping, TypeScript/Vite/Fastify build paths, keytar/pkg verification, persistent approval resume tests, and final deployment/CI evidence gate.

Process state: perform another SPEC/PLAN consistency check. If accepted, proceed to cold-start validation only; implementation remains paused.

## Freeze Readiness Fixes

Human review decision: PLAN architecture and task split pass. Three deterministic fixes are required before cold-start validation.

Applied fixes:

- Task/worktree mapping now uses `feature/integration` for Tasks 8-9 after governance and feedback branches are merged.
- Core Interfaces now define all previously referenced type names.
- `PendingRunSnapshot` now requires `elapsedMs` so approval resume does not reset wall-clock budget.
- Task 5 runs both governance and run snapshot tests in red and green verification.
- New-write path canonicalization appends the entire unresolved suffix from the nearest existing parent.
- WebUI tests use React Testing Library with `jsdom`.
- Task 17 requires final public deployment checks before completion and includes a second commit for real final evidence.

Process state: after verification, PLAN can be frozen for cold-start validation. Implementation remains paused until the cold-start gate is performed and reviewed.
