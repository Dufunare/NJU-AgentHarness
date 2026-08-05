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

## Cold-start Validation Result

Human review decision: cold-start validation was successful as a SPEC/PLAN clarity experiment, but the Task 1 and Task 2 implementation commits are not accepted as formal implementation quality evidence.

Cold-start branch evidence:

- Branch: `cold-start/claude-task1-2`.
- Base commit: `41cc012`.
- Task 1 commit: `c92792d`.
- Task 2 commit: `fd20b29`.
- Worktree/branch disposition: retained as cold-start evidence; implementation commits are not merged into `main` and should not be cherry-picked into formal implementation.

Observed strengths:

- The run used an isolated worktree and branch.
- It attempted only Task 1 and Task 2.
- It did not modify `SPEC.md`, `PLAN.md`, `AGENT_LOG.md`, or `SPEC_PROCESS.md`.
- Task 2 formed a real module-level RED when `src/config/loadConfig.ts` was missing.

Blocking findings:

- Pause behavior: the cold-start agent did not pause when it encountered the `.harness` default-path ambiguity. It changed its tests and continued. This violated the cold-start instruction and is itself recorded as process evidence.
- Task 1 type tests copied union values into runtime arrays and did not reliably test production type drift.
- Test files were not included in TypeScript typecheck, so type-level failures could be missed.
- Task 1 did not demonstrate a genuine type-contract RED after scaffold creation.
- Task 1 created throwing runtime stubs for `parseAgentResponse` and `HarnessCore`, which belong to Tasks 3 and 8.
- Task 2 did not implement `memory`/`trace` defaults despite the task title and SPEC default behavior.
- `.harness` defaults were ambiguous when `workspaceRoot` was a subdirectory.
- Raw-secret rejection and unknown-field policy were not fully specified.
- Task 2 used lexical path checks while the plan language said canonical workspace.
- The run did not execute the PLAN-required `npm ci`.
- Some tests used platform-specific absolute paths and did not clearly clean up temp directories.

Finding classification:

| Finding | Primary responsibility | Judgment |
| --- | --- | --- |
| Self-proving type tests | PLAN not specific enough + agent implementation not rigorous | Shared |
| Tests outside `tsc` | PLAN missing requirement | Specification defect |
| Throwing runtime stubs | Interface ownership unclear + agent scope control failure | Shared |
| Missing `memory`/`trace` defaults | SPEC/PLAN ambiguity | Specification defect |
| Did not pause on ambiguity | Agent did not follow cold-start prompt | Agent execution defect |
| Did not execute `npm ci` | Agent deviated from PLAN | Agent execution defect |
| Platform-specific test paths | PLAN was underspecified + agent made poor choices | Shared |

Documentation revisions made from this result:

- Task 1 now requires tests to be included in `tsc` typecheck.
- Task 1 now requires production type imports with `@ts-expect-error` and `satisfies`, and forbids self-proving hand-written union arrays.
- Task 1 now states that it defines shared types/interfaces only and must not create executable implementations or throwing stubs for `parseAgentResponse` or `HarnessCore`.
- Task 1 now requires a genuine type-contract RED after scaffold bootstrap before completion.
- SPEC and PLAN now distinguish `HarnessConfigInput` from normalized `HarnessConfig`.
- SPEC and PLAN now define omitted `memory`/`trace` defaults as workspace-relative: `<canonicalWorkspace>/.harness/memory.json` and `<canonicalWorkspace>/.harness/traces`.
- SPEC and PLAN now define explicit relative config-owned paths as config-file-relative and still required to land inside the workspace.
- SPEC and PLAN now define strict config schemas plus recursive sensitive-key rejection before parsing.
- PLAN now says Task 2 uses lexical normalization for non-existing config-owned paths, while full symlink/nearest-parent canonicalization remains Task 5 governance.
- PLAN now requires portable temp paths and cleanup in Task 2 tests.

Key before/after diff:

```text
Before: Task 1 could be read as implementing all symbols in Core Interfaces.
After: Task 1 defines types/interfaces only; Task 3 and Task 8 own runtime implementations.

Before: tests could sit outside tsc typecheck.
After: tests are included in tsconfig typecheck and type assertions must use production imports.

Before: memory.path and trace.path behavior was ambiguous for omitted defaults.
After: omitted defaults are workspace-relative; explicit paths are config-file-relative.

Before: raw-secret policy did not define unknown-field behavior.
After: all config objects are strict and sensitive keys are recursively rejected before parsing.
```

Process state: Pre-Implementation Gate remains open until the human confirms these revisions. Formal implementation must start from revised `main`, not from the cold-start implementation branch.

## 2026-08-03 - Cold-start Gate Confirmation

- Human confirmation: reviewed the cold-start findings and the revisions in commit `48a0a30`.
- Additional documentation refinements were applied after that review to record pause behavior, classify findings, define exact sensitive-key matching, and mark runtime symbol ownership in the PLAN.
- Cold-start implementation disposition: retained as evidence only; not merged or cherry-picked.
- SPEC/PLAN status: revised and approved for formal implementation.
- Pre-Implementation Gate: closed.
- Formal implementation must start from `main` at `48a0a30` or a later documentation-only descendant.

## 2026-08-04 - Task 17 Delivery Gate Notes

- Task 17 added dual CI definitions and delivery documentation without marking external evidence complete.
- Final GitHub Actions URL, NJU GitLab URL or screenshot reference, final commit hash, statuses, Docker build status, and Render public WebUI URL were pending at that time.
- The README public mock-only WebUI URL was also pending until Render was actually deployed and verified.
- The reflection file is only a skeleton; the final 1500-2500 Chinese-character body must be written by the student.
- Local verification confirmed the offline test/build/demo/binary paths. Docker verification is deferred to an environment with Docker installed, and external GitHub Actions, NJU GitLab, and Render checks are final delivery actions rather than local Task 17 evidence.

## 2026-08-05 — Post-Spec Revision: Dual CI Docker Responsibility Reallocation

**Trigger:** Real-environment execution revealed that the NJU GitLab shared runner does not support privileged Docker-in-Docker. The original SPEC §15 required GitLab CI to run a Docker build path alongside the same offline tests. The actual runner environment caused the DinD service to fail with mount permission denied, and the Docker daemon never listened on the expected port.

**Revision:** SPEC §15 no longer requires GitLab to build Docker. The revised requirements are:

- GitHub Actions runs offline tests, deterministic demos, Docker build, Windows x64 binary build, Windows binary smoke, and artifact upload.
- NJU GitLab runs a `unit-test` job with `npm ci`, `npm run ci:offline`, and `npm run demo:deterministic`.
- NJU GitLab shared runners do not support privileged DinD; Docker build is covered by GitHub Actions instead.

**Rationale:** This is a revision driven by real environment constraints, not an attempt to mask a failure. The Dockerfile is real and builds successfully on GitHub Actions (see `docs/verification/ci.md`). The course requirement for dual CI is still met — both platforms run the same offline test gate and deterministic demos. The Docker build path is preserved on the platform that can actually execute it.

**Human confirmation:** The human reviewed and approved this revision on 2026-08-05.

**Documents updated:**
- `SPEC.md` §15 (CI Requirements)
- `.gitlab-ci.yml` (removed unused `package` stage)
- `PLAN.md` (Task 17 post-completion notes)
- `README.md` (CI section)
- `docs/verification/ci.md` (NJU GitLab evidence)
- `SPEC_PROCESS.md` (this section)
- `AGENT_LOG.md` (operational log)

## 2026-08-05 — Post-Implementation Revision: Render Deployment and Evaluator Guide

**Trigger:** After Phase 1 merge to `main`, the human deployed the Render Web Service and the agent performed live verification and documentation updates.

**Findings from live verification:**

1. **Example config was not runnable:** `harness.config.example.json` referenced `examples/mock-script.json` which did not exist. This was a defect — the config was structurally valid but a `harness run` would fail because the mock script file was missing. Fixed by creating `examples/mock-scripts/basic-run.json` and updating the config reference.

2. **README was section-existence oriented, not evaluator-action oriented:** The original README checked all the boxes for required sections but did not guide an evaluator through a real audit path. The evaluator needed to discover the public URL, run scenarios, and check evidence without reading the entire document.

**Revisions applied:**

- **README transformed into evaluator audit guide:** Added Evaluator Quick Start with public URL, 5-minute audit path, complete CLI command reference, demo scenarios table, configuration reference, WebUI API endpoints, and expanded distribution/dependency documentation.
- **SPEC.md text updated:** Changed "temporary" deployment references to reflect the deployed service. Updated README requirement to include evaluator guide content.
- **Example config made runnable:** `harness.config.example.json` now points to an existing mock script. A full `harness run` completes successfully.
- **New evidence documents:** `docs/verification/render.md` (14 verified API tests), `docs/verification/final-checklist.md` (28-item course requirement matrix).

**Agent vs. human responsibility separation:**
- Human: Created Render Web Service, provided public URL.
- Agent: Performed live verification, wrote evidence, fixed defects, transformed documentation.
- Neither party invented URLs, statuses, hashes, or deployment details.

**Remaining:**
- Student-authored `REFLECTION.md` body.
- NJU GitLab pipeline URL capture.
- Final evidence commit clearing all remaining pending fields.
- Final dual CI pass.

## 2026-08-05 — Final Evidence Reconciliation

**Trigger:** The student provided the runtime-verified candidate commit `07e7976...`, confirmed GitHub Actions run #30994601454 PASS, NJU GitLab pipeline #317991 PASS, Render deploy SHA `07e7976...`, and GitHub Release 1.0.

**Agent actions:**
- Verified `origin/main` = `nju/main` = `07e7976...` via git refs.
- Verified GitHub Actions run via API: conclusion = success, headBranch = main, headSha = `07e7976...`.
- Verified GitHub Release 1.0 via API: not draft, asset `nju-agent-harness-win-x64.exe` (76,950,832 bytes, SHA-256 `B23EA583...`).
- Confirmed Render health and scenarios endpoints are live.
- Created `tests/docs/finalEvidence.test.ts` with 20 assertions (TDD: RED → GREEN).
- Restructured `docs/verification/ci.md` around the runtime-verified candidate.
- Updated `docs/verification/render.md` with deploy SHA and live status from human-confirmed Render Dashboard data.
- Updated `docs/verification/final-checklist.md` with real PR count (6), CI URLs, Release asset, Render SHA.
- Removed all stale placeholder markers from delivery documents.
- Fixed README documentation errors discovered during evidence reconciliation:
  - `provider check` was described as network reachability test; corrected to mock readiness / credential availability.
  - Config table had `llm.openaiCompatible` as a nested object; corrected to flat `llm.baseUrl`, `llm.model`, `llm.credentialRef`, `llm.timeoutMs`.
  - `credentialRef` was described with `<REF>_API_KEY` transformation convention; corrected to exact key string.
  - Added evaluator/submission links table with all verified URLs.
- Updated PLAN.md, SPEC_PROCESS.md (this section), and AGENT_LOG.md with final evidence closeout.
- Fixed `SPEC.md` §9.1 config schema listing: replaced `llm.openaiCompatible` with flat `llm.baseUrl`, `llm.model`, `llm.credentialRef`, `llm.timeoutMs`.

**Evidence provenance:**
- GitHub: verified via API.
- GitLab: pipeline URL and PASS status human-confirmed by student in authenticated NJU GitLab UI.
- Render: deploy SHA human-confirmed by student from Render Dashboard.
- Release: verified via API; asset downloaded and SHA-256 computed locally.
- No screenshots were used; no fields were invented.

**Remaining:**
- Student-authored `REFLECTION.md` body.
- Final GitHub/GitLab CI PASS after reflection commit.
