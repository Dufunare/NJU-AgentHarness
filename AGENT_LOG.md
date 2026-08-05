# AGENT_LOG

This log records the Superpowers-driven project process. It is process evidence, not implementation notes.

## 2026-08-01 - INIT-001 - Repository and Brainstorming Start

- Triggered skills: `superpowers:using-superpowers`, `superpowers:brainstorming`.
- Repository state: Git was already initialized on branch `main`, tracking `origin/main`; latest commit was `b7ae051 first commit`.
- Human request: proceed only with repository initialization and brainstorming; do not write harness implementation code.
- Process action: recognized that `git init` was unnecessary because `.git/` already exists.
- Process action: normalized course reference directory from `Docs/reference/` to `docs/reference/` to match the requested path.
- Human-provided frozen scope:
  - Must implement agent loop, LLM abstraction, tool dispatch, minimal memory, minimal governance, feedback loop, and declarative configuration.
  - Main depth dimension is feedback loop: deterministic sensors, failure classification, feedback reinjection, retry, and no-progress termination.
  - Must support Scripted Mock LLM and deterministic offline unit tests with no network or real LLM.
  - Minimum tools: `read_file`, `write_file`, `run_command`, `run_tests`.
  - Minimum governance: workspace path boundary, dangerous command interception, approval state, max rounds, and command timeout.
  - Memory is limited to simple structured project notes or checkpoints.
  - Delivery modes: CLI, thin WebUI, binary build, Docker startup.
  - Non-goals for V0: MCP, Skill, multi-agent, parallel scheduling, read/write locks, vector memory, complex RAG, cross-project global registry, and full Agent OS.
- Scope decision: V0 will be designed as a course-deliverable harness, not an Agent OS.
- Scope decision: feedback loop is the primary contribution; governance, memory, tools, LLM, config, CLI, WebUI, binary, and Docker remain minimal but complete.
- Manual/user modifications observed: course materials were already present as untracked files under `Docs/reference/`; README existed as a minimal title stub.

## Pending

- Ask at most three V0-impacting questions, one at a time.
- Present 2-3 minimal implementation approaches and recommend one.
- Present design sections and wait for human confirmation.
- After design confirmation, create `SPEC.md`.
- After `SPEC.md` confirmation, invoke `writing-plans` and create `PLAN.md`.
- Stop before implementation for cold-start validation.

## 2026-08-01 - BRAIN-001 - Technology Stack Decision

- Triggered skill: `superpowers:brainstorming`.
- Question asked: whether V0 should use TypeScript / Node.js.
- Human decision: TypeScript / Node.js is acceptable.
- Scope decision: V0 SPEC will assume TypeScript / Node.js for CLI, thin WebUI, Scripted Mock LLM tests, binary packaging, and Docker startup.
- Rationale: this stack keeps one language across the harness core, CLI, WebUI, configuration parsing, deterministic tests, and packaging path.

## 2026-08-01 - BRAIN-002 - LLM Provider Boundary

- Triggered skill: `superpowers:brainstorming`.
- Human decision: V0 deterministic baseline is `ScriptedMockLLM`.
- Scope decision: all core harness mechanisms, automated tests, and mechanism demos must run without network or a real model.
- Scope decision: provide an experimental OpenAI-compatible provider only to prove the LLM abstraction can connect to a real supplier.
- Boundary: the real provider supports only single-turn non-streaming requests, fixed timeout, and basic error normalization.
- Non-goals for real provider: production-grade retries, rate limiting, streaming output, and multi-provider compatibility.
- Test decision: the real provider is excluded from CI online tests; protocol conversion is tested deterministically through mock HTTP transport.

## 2026-08-01 - BRAIN-003 - Thin WebUI Boundary

- Triggered skill: `superpowers:brainstorming`.
- Human decision: accept the recommended thin WebUI scope.
- Scope decision: V0 WebUI is a local observation and mechanism-demo interface.
- Included WebUI behavior: start or inspect one mock harness run; display round trace, action, tool result, feedback classification, stop reason, and approval-pending state.
- WebUI non-goals: accounts, project management, multi-user collaboration, hosted backend, online deployment admin, and complex code editor.
- Rationale: this satisfies the course WebUI requirement without shifting the main contribution away from deterministic feedback-loop mechanisms.

## 2026-08-01 - BRAIN-004 - V0 Approach Selection

- Triggered skill: `superpowers:brainstorming`.
- Options presented:
  - Feedback-loop-first minimal modular harness.
  - CLI-first harness with WebUI reading trace files.
  - WebUI-driven harness demo.
- Human decision: choose the feedback-loop-first minimal modular harness.
- Human modification: absorb one trait from the CLI-first option: CLI is the primary development and test entry point, while WebUI is a thin visualization shell over the same core API, not merely a trace-file reader.
- Scope decision: core harness API must be UI-agnostic and reusable by CLI, WebUI, tests, and mechanism demos.

## 2026-08-01 - DESIGN-001 - Architecture Boundary Approval

- Triggered skill: `superpowers:brainstorming`.
- Design section: architecture and module boundaries.
- Human decision: approved.
- Approved boundary: TypeScript / Node.js single repository with UI-agnostic `HarnessCore`; CLI, WebUI, tests, and demos all consume the same core API.
- Approved modules: `core`, `llm`, `tools`, `governance`, `feedback`, `memory`, `config`, `trace`, `cli`, and `webui`.

## 2026-08-01 - DESIGN-002 - Core Data Flow and Feedback Approval

- Triggered skill: `superpowers:brainstorming`.
- Design section: core run data flow and feedback loop.
- Human decision: approved.
- Approved flow: config -> memory/context -> LLM decision -> governance -> tool execution -> feedback classification -> context reinjection -> trace -> stop condition.
- Approved feedback focus: deterministic sensors, failure classification, retry policy, no-progress detection, and ScriptedMockLLM-driven evidence.

## 2026-08-01 - DESIGN-003 - Governance Approval and Refinement

- Triggered skill: `superpowers:brainstorming`.
- Design section: governance, security, and approval state.
- Human decision: approved with refinement.
- Human refinement: Governance only performs policy judgment and state transition; it does not execute tools and does not depend on the LLM.
- Scope decision: all governance outcomes are represented as structured `GovernanceDecision` values and written into trace as the single source for CLI, WebUI, and tests.
- Approved governance scope: workspace path boundary, dangerous command interception, approval state, max rounds, command timeout, credential safety boundary, and audit trace.

## 2026-08-01 - DESIGN-004 - Configuration, Memory, Interfaces, and Delivery Approval

- Triggered skill: `superpowers:brainstorming`.
- Design section: configuration, memory, interfaces, WebUI, distribution, CI, and V0 scope boundary.
- Human decision: approved after rewriting the section into a confirmation version.
- Human refinement: use `harness.config.json` as the declarative project configuration file.
- Human refinement: memory is JSON local storage only, with `project_notes` and `checkpoints`, injected into context in a fixed order.
- Human refinement: CLI is the primary development and testing entry point with `run`, `demo`, `trace`, `config validate`, and `provider check`.
- Human refinement: WebUI is a local thin shell over `HarnessCore` and has no independent business logic.
- Human refinement at that time: binary delivery should prioritize runnable build artifacts for the target platform. This was superseded by PLAN-002, which requires a tested single-file Windows x64 executable.
- Human refinement: replace a general out-of-scope appendix framing with a V0 `Scope Boundary` that explicitly excludes MCP, Skill, multi-agent, parallel scheduling, vector memory, complex RAG, cross-project global registry, full Agent OS, and production-grade real provider management.

## 2026-08-01 - DESIGN-005 - Testing and Acceptance Approval

- Triggered skill: `superpowers:brainstorming`.
- Design section: testing, acceptance, and SPEC writing rules.
- Human decision: approved with wording refinement.
- Human refinement: acceptance wording should say "Non-goals 中列出的能力不会作为 V0 验收条件" rather than "V0 scope boundary 中列出的能力没有被偷偷实现为必需功能."
- Scope decision: all core tests and mechanism demos use `ScriptedMockLLM` and must not access network or real LLM APIs.
- Next process step: write complete `SPEC.md`, self-review it for ambiguity/open items/scope creep, then ask for human review before invoking `writing-plans`.

## 2026-08-01 - REVIEW-001 - SPEC Revision Required

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:brainstorming`.
- Human review decision: do not confirm `SPEC.md`; revise blocking issues before `writing-plans`.
- Required revisions accepted:
  - Add real V0 credential storage through `CredentialStore`, including OS keychain adapter, environment fallback, `.env` development fallback, hidden set, status, update, and clear flows.
  - Change WebUI from local-only to local plus temporary public mock-only demo deployment.
  - Close the minimum approval loop with `approve <run-id>`, `reject <run-id>`, `approvePendingAction()`, and `rejectPendingAction()`.
  - Remove `timeout` and budget outcomes from `GovernanceDecision`; command timeout belongs to `ToolResult` and feedback, while run budgets belong to `RunStopReason`.
  - Clarify completion semantics: passing tests are feedback; only explicit subsequent `done` completes a run.
  - Strengthen `ScriptedMockLLM` with input assertions proving feedback is present in context before corrective actions are returned.
  - Add non-functional requirements, complete technology choices, Open Design WebUI guidance, and dual CI requirements.
- Additional refinements accepted:
  - Use English wording for the non-goal acceptance boundary.
  - Rename `LLMProvider interface` tests to `LLMProvider contract tests`.
  - Replace dynamic severity escalation with a fixed severity mapping.
  - Exclude unstable fields from fingerprints.
  - Redact `AgentDecision.raw` before trace storage.
  - Store memory, trace, and pending approval state under protected `.harness/`.
  - Block agent-requested writes to `.harness/`.
  - Expand README final requirements.

## 2026-08-01 - REVIEW-002 - SPEC Revision Applied

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:brainstorming`.
- Files revised: `SPEC.md`, `README.md`, `SPEC_PROCESS.md`, `AGENT_LOG.md`.
- Self-review result: revised `SPEC.md` now covers credential storage, mock-only public WebUI deployment, resumable approval flow, timeout responsibility split, explicit completion semantics, input-asserting `ScriptedMockLLM`, non-functional requirements, technology choices, Open Design guidance, and dual CI.
- Self-review result: no harness implementation files were created.
- Process state: wait for human review of revised `SPEC.md`; do not invoke `writing-plans` until SPEC is confirmed.

## 2026-08-01 - REVIEW-003 - SPEC Final Small Fixes

- Triggered skill: `superpowers:receiving-code-review`.
- Human review decision: revise three remaining issues before formal SPEC confirmation.
- Revisions applied:
  - `invalid_action` is feedback only and no longer a `RunStopReason`; repeated invalid actions stop through retry/no-progress policy.
  - Real-provider first run now offers hidden credential input in interactive CLI mode; non-interactive mode fails before the LLM call and prints the safe setup command without secrets.
  - Public mock-only WebUI deployment now exposes only predefined mock scenarios, uses an isolated disposable workspace, registers no real providers or user-reachable outbound-network code paths, restricts commands to an explicit allowlist, and rejects arbitrary mock scripts, project paths, commands, or uploaded repositories.
  - Packaging wording now leaves utility selection to `PLAN.md` while keeping the SPEC-level Windows x64 runnable artifact requirement fixed.

## 2026-08-01 - PLAN-001 - PLAN Generation

- Triggered skill: `superpowers:writing-plans`.
- Human decision: revised `SPEC.md` is approved.
- Process action: created root `PLAN.md` as the course-required implementation plan.
- Plan scope: documentation only; no harness implementation files were created.
- Plan structure: 16 TDD tasks covering tooling, config, trace, LLM providers, credentials, governance, tools, feedback, memory, core loop, CLI, WebUI, packaging, CI, acceptance tests, delivery docs, and cold-start gate.
- Next gate: stop after SPEC and PLAN; wait for cold-start validation before implementation.

## 2026-08-01 - PLAN-002 - SPEC/PLAN Consistency Revision

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:writing-plans`.
- Human review decision: revise a small set of SPEC omissions and rewrite PLAN items that encouraged empty-shell implementation.
- SPEC decisions:
  - `testCommand` and `outputLimits` are explicit config fields.
  - `run_tests` is an explicit agent tool action and executes only `config.testCommand`; it cannot be repointed by agent arguments.
  - V0 primary distribution is a tested single-file Windows x64 executable.
  - Docker is an additional Linux x64 runtime and Render public mock-only WebUI path built from source, not the primary artifact.
  - Public-demo network safety is expressed as a code-testable constraint: no registered real providers and no user-reachable outbound-network code paths.
  - `RunResult` is a formal shared data model for Core, CLI, WebUI, and tests.
  - `REFLECTION.md`, final CI pass evidence, public WebUI URL, and third-party dependency/license documentation are final delivery acceptance items.
- PLAN decisions:
  - Cold-start validation is a pre-implementation gate, not a late implementation task.
  - PLAN tasks are reorganized into 13 mechanism-focused tasks.
  - CLI, demos, WebUI, Docker, and CI must be tested through real shared-core behavior, not fixed dummy strings.
- Manual/user modifications observed: human reviewer supplied the SPEC corrections and PLAN rewrite constraints in the latest review.
- Plan scope: documentation only; no harness implementation files were created.

## 2026-08-01 - PLAN-003 - Contract and Cold-start Readiness Revision

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:writing-plans`.
- Human review decision: SPEC conditionally passes after four small fixes; PLAN is not yet ready for cold-start until contracts and task granularity are corrected.
- SPEC decisions:
  - Keep nested `AgentDecision` and add explicit `LlmOutput -> parseAgentResponse -> AgentDecision` flow.
  - Define `RunResult.status` values and mapping to `RunStopReason`.
  - Add `PendingRunSnapshot` for cross-process approval resume.
  - Change WebUI wording from pure observation to observational with minimal approve/reject controls.
- PLAN decisions:
  - `ScriptedMockLLM` returns raw `LlmOutput` and does not bypass parser.
  - Parser owns unknown tool, disabled tool, and tool argument schema failures as `invalid_action`.
  - `run_tests` has strict empty args; extra `command` becomes `invalid_action`.
  - Core dependency interfaces are explicitly defined, including `TraceStore.read` and `RunSnapshotStore`.
  - Cold-start validation uses dependency-ready early tasks, recommended Task 1 and Task 2.
  - Worktree/PR mapping and task dependencies are explicit.
  - Delivery tasks are split into provider, credentials, CLI, Fastify API, React WebUI, binary, Docker/Render, and CI/final delivery gate.
  - Single-file binary verification includes keytar/native addon risk checks.
- Plan scope: documentation only; no harness implementation files were created.

## 2026-08-01 - PLAN-004 - Freeze Readiness Fixes

- Triggered skill: `superpowers:receiving-code-review`.
- Human review decision: PLAN architecture and task split pass; fix three deterministic issues before cold-start validation.
- Fixes applied:
  - Moved Tasks 8-9 into `feature/integration`; integration starts from latest `main` after `feature/governance` and `feature/feedback` are merged.
  - Added minimal definitions for previously referenced Core Interface types, including `ContextMessage`, `HarnessConfig`, `ApprovalRequest`, `RunState`, `FeedbackInput`, `FeedbackResult`, `NoProgressDecision`, `RetryState`, `MemoryCheckpoint`, and `TraceEntry`.
  - Changed `PendingRunSnapshot` to require `elapsedMs`, removing the ambiguous `startedAt` alternative.
  - Added `tests/approvals/runSnapshotStore.test.ts` to Task 5 red and green verification commands.
  - Updated new-path canonicalization wording to append the entire unresolved path suffix.
  - Chose React Testing Library with `jsdom` for WebUI tests.
  - Added the final evidence commit and made public deployment checks mandatory before Task 17 completion.
- Plan scope: documentation only; no harness implementation files were created.

## 2026-08-03 - COLDSTART-001 - Task 1/2 Cold-start Review

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:writing-plans`.
- Human review decision: cold-start validation completed, but the implementation commits are process evidence only and are not accepted for merge.
- Evidence branch: `cold-start/claude-task1-2`.
- Evidence commits: Task 1 `c92792d`; Task 2 `fd20b29`; base `41cc012`.
- Branch disposition: retain as cold-start evidence; do not merge or cherry-pick into formal implementation.
- Findings recorded:
  - Task 1 type tests did not reliably test production types and tests were outside `tsc` typecheck.
  - Task 1 produced runtime stubs for later tasks.
  - Task 2 missed `memory`/`trace` defaults and exposed `.harness` path ambiguity.
  - Raw-secret and unknown-field config policy needed explicit definition.
  - Task 2 path normalization language needed to distinguish lexical config normalization from governance canonicalization.
- Documentation action:
  - Revised `SPEC.md` and `PLAN.md` to close the discovered ambiguity.
  - Recorded detailed findings and before/after diff in `SPEC_PROCESS.md`.
- Process state: wait for human confirmation before formal implementation starts from revised `main`.

## 2026-08-03 - COLDSTART-002 - Gate Confirmation

- Human confirmation: cold-start findings and the `48a0a30` revisions were reviewed.
- Additional refinements:
  - Recorded that the cold-start agent should have paused on the `.harness` ambiguity but instead changed tests and continued.
  - Classified findings by likely responsibility: specification defect, agent execution defect, or shared.
  - Defined exact sensitive-key matching by normalized exact key names.
  - Marked `parseAgentResponse` and `HarnessCore` ownership in `PLAN.md`.
- Cold-start branch disposition: `cold-start/claude-task1-2` remains evidence only; do not merge or cherry-pick.
- SPEC/PLAN status: approved for formal implementation.
- Pre-Implementation Gate: closed.
- Formal implementation must start from `main` at `48a0a30` or a later documentation-only descendant.

## 2026-08-03 - FORMAL-001 - Task 1 Scaffold and Shared Types

- Triggered skills: `superpowers:using-superpowers`, `superpowers:using-git-worktrees`, `superpowers:subagent-driven-development`, `superpowers:test-driven-development`, `superpowers:requesting-code-review`, and `superpowers:verification-before-completion`.
- Formal baseline: `main` descendant `ed3990ded6ce7be1bc90433c1e79a2caef2d5d40`.
- Worktree: `.worktrees/feature-core-loop` on branch `feature/core-loop`.
- Scope: Task 1 only, covering TypeScript/Node scaffold, lockfile, strict TypeScript config, Vitest config, shared type/interface declarations, and type-contract tests.
- Fresh implementer subagent: `Lagrange` (`019fc73f-a3f8-7ec3-8a83-14876a63127c`).
- Implementer pause/blocker: dependency installation timed out; the subagent stopped and reported instead of substituting dependencies.
- Controller continuation: retried dependency installation with explicit elevated network/sandbox approval; generated `package-lock.json` and completed Task 1.
- TDD evidence:
  - Initial RED: `npm test -- tests/types/types.test.ts` failed before scaffold existed.
  - Type-contract RED: temporarily adding `invalid_action` to `RunStopReason` caused `tsc` to fail with unused `@ts-expect-error`.
  - Final GREEN: `npm.cmd ci`, `npm.cmd run typecheck`, `npm.cmd test -- tests/types/types.test.ts`, and `npm.cmd run ci:offline` all exited 0.
- Code review:
  - First reviewer: `Copernicus` (`019fc750-89b5-79e1-8645-f34dee3b9aca`) found two Important issues: React dependency placement and Vitest web/server environment routing.
  - Fixes applied: moved `react` and `react-dom` to `devDependencies`; narrowed jsdom test globs so server tests remain in the Node project.
  - Re-reviewer: `Helmholtz` (`019fc753-d7f5-73e2-add4-6433187d2164`) reported no Critical, Important, or Minor issues.
- Task 1 code commit: `7fb9eb996021e0d3ad416daf12f67f574a95bcdc` (`chore: scaffold harness project`).
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed during Task 1: none.

## 2026-08-03 - FORMAL-002 - Task 2 Config Loader

- Triggered skills: `superpowers:subagent-driven-development`, `superpowers:test-driven-development`, `superpowers:requesting-code-review`, `superpowers:verification-before-completion`, and `superpowers:systematic-debugging` as needed for review-fix work.
- Formal baseline: `feature/core-loop` descendant `25d4e724e571cc8e5179b4d6b5f9bf3d5e9c9841`.
- Scope: Task 2 only, covering Zod config schema, `loadConfig`, config-owned path normalization, omitted memory/trace defaults, output limit fields, raw sensitive-key rejection, strict object policy, and example config.
- Fresh implementer subagent: `Nash` (`019fc757-d485-77b0-b94f-53be7148096a`).
- Implementer pause/blocker: the subagent completed implementation and verification but stopped after staging before report/commit because its response window was ending.
- Controller continuation: inspected staged diff, reran verification, strengthened tests for nested strict objects and sensitive-key edge cases, wrote the report, and committed.
- TDD evidence:
  - Initial RED: `npm.cmd test -- tests/config/config.test.ts` failed before config loader files existed.
  - Final GREEN: `npm.cmd test -- tests/config/config.test.ts`, `npm.cmd run typecheck`, and `npm.cmd run ci:offline` all exited 0.
- Code review:
  - First reviewer: `Tesla` (`019fc75e-2971-7aa1-b038-a755ab5eb3a8`) found one Important issue: tests did not yet cover `openai_compatible` strictness, array recursive sensitive-key scanning, and exact `token`/`secret`/`password` matching.
  - Fixes applied: added table-driven coverage for `openai_compatible` unknown fields, sensitive keys inside arrays, and all exact normalized sensitive keys while preserving the `tokenLimit` substring non-match assertion.
  - Re-reviewer: `Herschel` (`019fc760-a65d-7af2-b545-87b27bafa941`) reported no Critical, Important, or Minor issues.
- Task 2 code commit: `def876b37cee1392ae256390f8588606594aa7cc` (`feat: add validated harness config`).
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed during Task 2: none.

## 2026-08-03 - FORMAL-003 - Task 3 LLM Contracts

- Triggered skills: `superpowers:subagent-driven-development`, `superpowers:test-driven-development`, `superpowers:requesting-code-review`, `superpowers:verification-before-completion`, and `superpowers:systematic-debugging` for the review-fix loop.
- Formal baseline: `feature/core-loop` descendant `8b00fb6ba82b86c4da6d5b2c2dc812f49cbcc74a`.
- Scope: Task 3 only, covering `LLMProvider` module placement, `parseAgentResponse`, strict action schemas, invalid-action normalization, `ScriptedMockLLM`, and mock input assertions.
- Fresh implementer subagent: `Fermat` (`019fc763-acd9-7441-8d01-f8fd9faa09a9`).
- TDD evidence:
  - Initial RED: `npm.cmd test -- tests/llm` failed before the LLM parser/mock modules existed.
  - Final GREEN: `npm.cmd test -- tests/llm`, `npm.cmd run typecheck`, and `npm.cmd run ci:offline` all exited 0.
- Code review:
  - First reviewer: `Leibniz` (`019fc76b-9e9f-7f61-b912-c1b1bdca4f00`) found no Critical or Important issues and one Minor issue: `feedbackClassification` could be satisfied by incidental prose.
  - Fix applied: added a negative mock test and changed `feedbackClassification` matching to require JSON `classification` or explicit `classification=<value>`.
  - Re-reviewer: `Hilbert` (`019fc76e-cd70-71a0-8e3e-6d0bdf955ae3`) reported no Critical, Important, or Minor issues.
- Task 3 code commit: `2b7ea07027eb32eda41b09d9ab9e4e0e9ae52190` (`feat: add deterministic llm contracts`).
- Contract boundary: `ScriptedMockLLM.next()` returns raw `LlmOutput` and does not call or bypass `parseAgentResponse`.
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed during Task 3: none.

## 2026-08-03 - FORMAL-004 - Task 4 Tool Registry and Core Tools

- Triggered skills: `superpowers:subagent-driven-development`, `superpowers:test-driven-development`, `superpowers:requesting-code-review`, `superpowers:verification-before-completion`, and `superpowers:systematic-debugging` for review-fix root-cause work.
- Formal baseline: `feature/core-loop` descendant `6512447e54f798df25bd4562aa0e6cb77e998454`.
- Scope: Task 4 only, covering `ToolRegistry`, `read_file`, `write_file`, `run_command`, `run_tests`, parser-level tool validation tests, output truncation, command timeout normalization, and tool result normalization.
- Fresh implementer subagent: `Maxwell` (`019fc771-5a96-7200-a46c-5055dc41776e`).
- TDD evidence:
  - Initial RED: `npm.cmd test -- tests/tools/tools.test.ts` failed before tool modules existed.
  - Review-fix RED: maxBuffer/nonnumeric exec error test initially failed because the result was incorrectly reported as success.
  - Review-fix RED: lexical workspace escape test initially failed because `write_file` could write `../outside`.
  - Review-fix RED: self-SIGTERM test initially exposed timeout classification coupling to child signal state.
  - Final GREEN: `npm.cmd test -- tests/tools/tools.test.ts`, `npm.cmd run typecheck`, and `npm.cmd run ci:offline` all exited 0.
- Code review:
  - First reviewer: `Volta` (`019fc778-9dff-7f01-9d44-0391acd42210`) found one Important issue: nonnumeric `exec` errors were reported as success.
  - Second reviewer: `Mill` (`019fc77c-34b3-7810-8457-cb2da8f6b4c3`) confirmed that fix and found one Important issue: file tools lacked lexical workspace containment.
  - Third reviewer: `Laplace` (`019fc7b5-5337-7d03-864a-35e14d86b0b4`) confirmed that fix and found one Important issue: external/self SIGTERM could be misclassified as harness timeout.
  - Final reviewer: `Mencius` (`019fc7b9-8186-7c81-a0cb-2ab7877a21b0`) reported no Critical, Important, or Minor issues.
- Fixes applied:
  - Nonnumeric process errors now return `status: failure` and `exitCode: null`.
  - File tools now perform minimal lexical workspace containment for `read_file` and `write_file` without implementing Task 5 symlink governance.
  - Timeout classification now depends on the harness-owned `timedOut` flag, not child `SIGTERM`/`killed` state alone.
  - Windows temp cleanup retries were added for bounded test cleanup after child-process errors.
- Task 4 code commit: `bee1a72c87986e071a31fb15ddd44161426b69c1` (`feat: add tool registry and core tools`).
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed during Task 4: none.

## 2026-08-03 - REVIEWFIX-001 - Core Loop Branch External Review Fixes

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:test-driven-development`, `superpowers:systematic-debugging`, `superpowers:requesting-code-review`, and `superpowers:verification-before-completion`.
- Human decision: keep `feature/core-loop` as-is after the first finishing prompt, then fix three external Important findings before push/PR.
- Scope: review-fix only on `feature/core-loop`; no merge and no PR creation during the fix loop.
- Important findings fixed:
  - `truncateText` now keeps `[TRUNCATED]` inside the configured total length for stdout, stderr, and file content excerpts.
  - `ToolRegistry` now validates strict `call_tool` action structure before invoking handlers; parser and registry reuse shared strict action schemas.
  - POSIX command timeouts now run commands in a detached process group and terminate the group on harness timeout; Windows keeps `taskkill /t /f`.
- Additional requested assessment: Task 2 symlink workspace behavior is now tested and fixed. Config loading resolves explicit runtime paths from the real config file directory so canonical workspace and explicit paths share one coordinate system.
- TDD evidence:
  - New Task 4 tests initially failed for malformed `call_tool` dispatch and total-length truncation.
  - New config symlink regression initially failed because explicit runtime paths were resolved from the symlinked config path while `workspaceRoot` was canonicalized.
  - Fixes were applied after the failures were observed.
- Verification:
  - `npm.cmd test -- tests/tools/tools.test.ts`: exit 0, 15 passed and 1 POSIX-only test skipped on Windows.
  - `npm.cmd test -- tests/config/config.test.ts`: exit 0, 10 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd run ci:offline`: exit 0, 38 passed and 1 POSIX-only test skipped on Windows.
- Scoped reviewer: `Anscombe` (`019fc7d2-f143-7973-a7e7-450ff32206e1`) reported no Critical or Important issues and assessed the patch as ready to commit/push.
- Minor reviewer note retained: symlink tests return early if symlink creation is unavailable, which is accepted for portability.
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed: external review findings were provided by the human; no direct file edits by the human were observed.

## 2026-08-03 - INTEGRATION-001 - PR #1 Merge and Governance Worktree Start

- Triggered skills: `superpowers:finishing-a-development-branch`, `superpowers:using-git-worktrees`, `superpowers:subagent-driven-development`, `superpowers:test-driven-development`, and `superpowers:verification-before-completion`.
- Human instruction: merge PR #1 before starting Task 5; do not continue on `feature/core-loop`.
- PR #1 transition: marked ready for review, then merged with GitHub merge method `merge` to preserve task commit SHAs.
- PR #1 merge commit: `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`.
- Local `main` update: fast-forwarded to `origin/main` at `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`.
- Post-merge verification on local `main`: `npm.cmd run ci:offline` exited 0 with 38 passed and 1 skipped after installing dependencies with `npm.cmd ci`.
- Cleanup: removed local `.worktrees/feature-core-loop`, pruned worktree metadata, and deleted local branch `feature/core-loop`.
- Remote branch note: remote `origin/feature/core-loop` was left intact; deleting remote branches remains a separate explicit remote operation.
- New formal worktree: `.worktrees/feature-governance` on branch `feature/governance`, created from merged `main` at `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`.
- Governance baseline verification: `npm.cmd ci` and `npm.cmd run ci:offline` exited 0 with 38 passed and 1 skipped before Task 5 implementation.

## 2026-08-03 - FORMAL-005 - Task 5 Governance and Approval State

- Formal baseline: merged `main` at `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`.
- Worktree: `.worktrees/feature-governance` on branch `feature/governance`.
- Scope: Task 5 only, covering workspace boundary governance, protected `.harness/` write denial, dangerous command classification, approval persistence, and pending run snapshot persistence.
- Fresh implementer subagent: `Harvey` (`019fc7fa-16f6-7062-bcdb-d1d28f8f2d7d`).
- TDD evidence:
  - Initial RED: `npm.cmd test -- tests/governance/governance.test.ts tests/approvals/runSnapshotStore.test.ts` failed before governance and approval modules existed.
  - Review-fix RED: new regression tests for `rm -rf ../outside`, `rm -rf ./inside /tmp/outside`, bare `env`, and bare `printenv` initially failed because those commands were allowed.
  - Final GREEN: `npm.cmd test -- tests/governance/governance.test.ts tests/approvals/runSnapshotStore.test.ts`, `npm.cmd run typecheck`, and `npm.cmd run ci:offline` all exited 0.
- Code review:
  - Task reviewer: `Sartre` (`019fc7ff-6834-75f2-8b4b-d4e9f6079fdf`) found two Important issues in command governance: relative workspace-external recursive deletion and multi-target external recursive deletion could bypass the classifier.
  - Safety-adjacent Minor also fixed: bare `env` and `printenv` were denied because they can expose credential-bearing process environments.
  - Scoped re-review by `Sartre` reported all findings addressed and no new Critical or Important breakage.
- Task 5 code commit: `98ed65dc52827fa75fc0e26d00d459e22990dfc7` (`feat: add governance and approval state`).
- Task 5 review fix commit: `563cc1c316f6a2cfcd109686376fb4590f5b6a55` (`fix: tighten dangerous command governance`).
- Verification:
  - `npm.cmd test -- tests/governance/governance.test.ts tests/approvals/runSnapshotStore.test.ts`: exit 0, 16 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `git diff --check`: exit 0.
  - `npm.cmd run ci:offline`: exit 0, 54 passed and 1 skipped.
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed during Task 5: none.

## 2026-08-03 - REVIEWFIX-002 - Governance Branch External Review Fixes

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:test-driven-development`, `superpowers:requesting-code-review`, and `superpowers:verification-before-completion`.
- Human decision: keep `feature/governance` as-is and fix external Important findings before PR creation.
- Scope: review-fix only on `feature/governance`; no PR was created during the fix loop.
- Important findings fixed:
  - Quoted recursive deletion targets such as `rm -rf "../outside dir"` and `rm -rf '/tmp/outside dir'` are parsed without simple whitespace splitting and denied when outside the workspace.
  - Unparseable recursive deletion command arguments fail closed.
  - Windows x64 recursive deletion forms are covered: `Remove-Item -Recurse`, `Remove-Item -Path ... -Recurse`, `rmdir /s /q`, and `rd /s /q`.
  - Approval policy matching uses token-sequence command matching; whitespace-equivalent `git push` commands match, while quoted text such as `echo "git push"` does not trigger approval.
  - Provider-prefixed credential output references such as `OPENAI_API_KEY`, `GITHUB_TOKEN`, and `NPM_TOKEN` are denied across POSIX, PowerShell, and CMD syntaxes.
- Review-fix TDD evidence:
  - Initial RED: `npm.cmd test -- tests/governance/governance.test.ts` failed with 14 new review-case failures.
  - Scoped-review RED: `rmdir /s /q .\inside` initially failed because `/s` and `/q` were treated as deletion targets.
  - Final GREEN: all requested verification commands exited 0.
- Scoped reviewer: `Faraday` (`019fc81e-9a9f-7b03-8529-e79731ae14d5`).
  - First scoped review confirmed the four external findings were addressed and found one new Important false positive in CMD option handling.
  - Second scoped review confirmed the CMD option handling fix and reported no new Critical or Important breakage.
- Task 5 external branch review fix commit: `1a999e67dbc0f859f53472b4c6af3d75c69215d5` (`fix: address governance branch review findings`).
- Verification:
  - `npm.cmd test -- tests/governance/governance.test.ts`: exit 0, 29 passed.
  - `npm.cmd test -- tests/approvals/runSnapshotStore.test.ts`: exit 0, 3 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd run ci:offline`: exit 0, 70 passed and 1 skipped.
  - `git diff --check`: exit 0 with only CRLF warnings.
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed: external review findings were provided by the human; no direct file edits by the human were observed.

## 2026-08-03 - FORMAL-006 - Feedback Worktree Start and Task 6 Memory/Trace

- Triggered skills: `superpowers:using-git-worktrees`, `superpowers:subagent-driven-development`, `superpowers:test-driven-development`, `superpowers:requesting-code-review`, and `superpowers:verification-before-completion`.
- Human instruction: do not merge PR #2 yet; create `feature/feedback` independently from current formal `main` baseline `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`.
- Worktree: `.worktrees/feature-feedback` on branch `feature/feedback`.
- Branch baseline: `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`; no `feature/governance` code was copied, cherry-picked, or referenced.
- Baseline verification: `npm.cmd ci` and `npm.cmd run ci:offline` exited 0 with 38 passed and 1 skipped.
- Scope: Task 6 only, covering JSON memory store, incremental trace persistence, and trace redaction.
- Fresh implementer subagent: `Noether` (`019fc836-c0ac-7e10-bca8-6cf4d59fe83d`).
- TDD evidence:
  - Initial RED: `npm.cmd test -- tests/memory tests/trace` failed before memory and trace modules existed.
  - Review-fix RED: concurrent trace appends dropped an entry, and traversal-shaped trace run ids were accepted.
  - Final GREEN: `npm.cmd test -- tests/memory tests/trace`, `npm.cmd run typecheck`, and `npm.cmd run ci:offline` all exited 0.
- Code review:
  - Task reviewer: `Galileo` (`019fc83b-fe07-7973-8b92-2070446f8a1a`) found two Important issues: unsynchronized trace append read-modify-write and unsafe trace `runId` path construction.
  - Fix applied: serialized trace appends per run and rejected invalid trace run ids before read/write.
  - Scoped re-review by `Galileo` reported both findings addressed and no new Critical or Important breakage.
- Task 6 code commit: `eb8bf033db9ffb993c137818e196c14c74e193f0` (`feat: add memory and trace stores`).
- Task 6 review fix commit: `c2f0615569371b260b6907430e658dc07c0af300` (`fix: harden trace persistence`).
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed during Task 6: none.

## 2026-08-03 - FORMAL-007 - Task 7 Deterministic Feedback

- Scope: Task 7 only, covering process sensor reports, feedback classification, fingerprinting, retry policy, and no-progress detection.
- Fresh implementer subagent: `Popper` (`019fc842-6799-7881-a23e-17f0e365cf68`).
- Implementer pause/blocker: `Popper` paused with `NEEDS_CONTEXT` because the Task 7 brief referenced the fixed severity mapping from SPEC section 9.6. The controller supplied the mapping and resumed the task.
- TDD evidence:
  - Initial RED: `npm.cmd test -- tests/feedback/feedback.test.ts` failed before feedback modules existed.
  - Review-fix RED: timestamp-like text remained in fingerprints, Jest failed-test extraction double-counted suite headers and bullet failures, and omitted `exitCode` produced `undefined` in summaries.
  - Final branch-review RED: `invalid_action` returned `stop`, invalid-action reasons were dropped from fingerprints, meaningful whitespace was collapsed, and concurrent memory checkpoint appends lost data.
  - Final GREEN: focused feedback tests, focused memory/trace tests, `npm.cmd run typecheck`, and `npm.cmd run ci:offline` all exited 0.
- Code review:
  - Task reviewer: `Feynman` (`019fc849-c53f-7c10-9048-1daa2d96cd3b`) found two Important issues and one Minor issue in fingerprint stability, Jest failed-test extraction, and omitted exit-code summaries.
  - Scoped re-review by `Feynman` reported all Task 7 findings addressed and no new Critical or Important breakage.
  - Final branch reviewer: `Carver` (`019fc852-f761-76d1-84ac-de5ac6a2e506`) found three Important branch-level issues: `invalid_action` stopped immediately, fingerprints over-normalized meaningful differences, and memory checkpoint appends were unsynchronized.
  - Final fix subagent: `Mendel` (`019fc85a-a4c2-7822-baef-03592fd1055a`) fixed all final review findings in one wave.
  - Final scoped re-reviewer: `Kierkegaard` (`019fc85e-ff3e-7030-a625-2a5b3cb09612`) reported all final findings addressed and no new Critical or Important breakage.
- Task 7 code commit: `d7dfed052032dc183b06205f413f96d567c8bedd` (`feat: add deterministic feedback loop`).
- Task 7 review fix commit: `e1b286c934915e601c2b87fa75222d90ff54e913` (`fix: stabilize feedback fingerprints`).
- Feedback branch final review fix commit: `c68d4ec4e4c14b1ecb406c4b74add720fa42f55f` (`fix: address feedback branch review findings`).
- Verification:
  - `npm.cmd test -- tests/memory tests/trace`: exit 0.
  - `npm.cmd test -- tests/feedback/feedback.test.ts`: exit 0.
  - `npm.cmd run typecheck`: exit 0.
  - `git diff --check`: exit 0.
  - `npm.cmd run ci:offline`: exit 0 after final fix, 67 passed and 1 skipped.
- Residual note: memory checkpoint serialization is per `JsonMemoryStore` instance. Cross-process locking is out of V0 scope because parallel scheduling and read/write locking are non-goals.
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed during Task 7: none.

## 2026-08-04 - INTEGRATION-002 - PR #2 Merge and Feedback Branch Sync

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:requesting-code-review`, and `superpowers:verification-before-completion`.
- Human instruction: merge PR #2 with GitHub merge method `merge`, then sync `feature/feedback` with the updated `main` by ordinary merge only.
- PR #2 expected head: `a90bf68f4408925f7dc2c34528994d92062593a3`.
- PR #2 merge commit on `main`: `813278fd2334d71e9458d518f0656996981849d7`.
- Local `main` update: fast-forwarded to `origin/main` at `813278fd2334d71e9458d518f0656996981849d7`.
- Post-PR #2 verification on local `main`: `npm.cmd run ci:offline` exited 0 with 70 passed and 1 skipped; `git status --short` was empty.
- Feedback sync: `feature/feedback` was merged with `origin/main` using `git merge --no-ff origin/main`.
- Conflict scope: semantic documentation merge for `PLAN.md` and `AGENT_LOG.md`; no rebase, cherry-pick, copied governance files, or whole-file conflict checkout was used.
- Process ordering note: Task 5 governance and Tasks 6-7 feedback were developed on independent branches from the same PR #1 baseline; this sync preserves both evidence streams before PR #3 integration.
- Manual/user modifications observed: the human explicitly authorized this merge-from-main conflict resolution and required PR #3's later merge to use the new feedback head SHA.

## 2026-08-04 - INTEGRATION-003 - PR #3 Merge and Task 8 HarnessCore

- Triggered skills: `superpowers:using-git-worktrees`, `superpowers:subagent-driven-development`, `superpowers:test-driven-development`, `superpowers:requesting-code-review`, and `superpowers:verification-before-completion`.
- PR #3 merge: `feature/feedback` was merged into `main` with GitHub merge method `merge`.
- PR #3 expected head at merge time: `c7bfa27bf73b2e05080bd6dc81fc20786a622076`.
- PR #3 merge commit on `main`: `7bcd2848c0d8a4e0ae2db4abd1f366589f71baba`.
- Final integrated `main` verification after PR #2 and PR #3:
  - `npm.cmd run ci:offline`: exit 0, 99 passed and 1 skipped.
  - `npm.cmd run typecheck`: exit 0.
  - `git diff --check`: exit 0.
  - `git status --short`: empty.
- Cleanup: removed local `feature/feedback` worktree, pruned worktree metadata, and deleted local branches `feature/feedback` and `feature/governance`.
- Cleanup residual: local `.worktrees/feature-governance` directory remained on disk because Windows reported it was in use by another process after Git worktree metadata removal; remote branches were intentionally left intact.
- New formal worktree: `.worktrees/feature-integration` on branch `feature/integration`, created from merged `main` at `7bcd2848c0d8a4e0ae2db4abd1f366589f71baba`.
- Integration baseline verification: `npm.cmd ci` exited 0 with one dependency deprecation warning; `npm.cmd run ci:offline` exited 0 with 99 passed and 1 skipped.
- Scope: Task 8 only, covering `HarnessCore` orchestration, deterministic context construction, feedback reinjection, run guards, resumable approval, rejection, fatal trace recording, and `RunResult`.
- Fresh implementer subagent: `Curie` (`019fca6b-cd04-7b91-b953-4876f80abafa`).
- TDD evidence:
  - Initial RED: `npm.cmd test -- tests/core/harnessCore.test.ts` failed before `src/core/context.ts` and `src/core/harnessCore.ts` existed.
  - Review-fix RED: new tests failed because terminal feedback did not flow through `FeedbackEngine`, non-completed results omitted `finalMessage`, and deterministic budget/retry assertions were not yet satisfied.
  - Final GREEN: focused core+feedback tests, full test suite, typecheck, and diff check all exited 0.
- Code review:
  - Task reviewer: `Zeno` (`019fca74-d95e-7180-8200-4c37d091db83`) found two Important issues: terminal feedback was constructed in core instead of centralized feedback policy, and `RunResult.finalMessage` was omitted on non-completed results.
  - Reviewer also found one Minor/spec coverage gap for exact retry-state restoration, elapsed-budget continuity, and wall-clock guard coverage.
  - Fix applied: extended `FeedbackInput` with terminal events, centralized terminal feedback in feedback classifier/fingerprint logic, required `finalMessage: string | undefined`, and added deterministic fake-clock coverage.
  - Scoped re-review by `Zeno` reported all findings addressed and no new Critical or Important breakage.
- Task 8 code commit: `728ea216b64d5ba317caa7ce338862991bfc3b83` (`feat: add harness core loop`).
- Task 8 review fix commit: `5ea4415d55c0769b8088fc3bb87ed17bfbdd0656` (`fix: centralize terminal feedback in harness core`).
- Verification:
  - `npm.cmd test -- tests/core/harnessCore.test.ts tests/feedback/feedback.test.ts`: exit 0, 30 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd test`: exit 0, 110 passed and 1 skipped.
  - `git diff --check HEAD~1..HEAD`: exit 0.
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed: the human authorized ordinary merge-from-main conflict resolution for PR #3 and instructed that PR #3 use the new head SHA; no direct file edits by the human were observed.

## 2026-08-04 - INTEGRATION-004 - Task 9 Deterministic Mechanism Demos

- Scope: Task 9 only, covering offline mechanism demos for guardrail blocking, feedback-driven correction, no-progress termination, and approval resume/reject flow.
- Fresh implementer subagent: `Meitner` (`019fca81-2810-7e31-a972-28c066180825`).
- TDD evidence:
  - Initial RED: `npm.cmd test -- tests/acceptance/mechanisms.test.ts` failed before `src/demos/scenarios.ts` existed.
  - Review-fix RED: an external-CWD regression failed because mock scripts were resolved from `process.cwd()`.
  - Final GREEN: focused acceptance tests, full test suite, typecheck, and diff check all exited 0.
- Code review:
  - Task reviewer: `Planck` (`019fca8e-70c6-7db0-b65c-54b6791d7c06`) found one Important issue: `runDemoScenario(name)` failed when called outside the repository root because script assets were located from caller CWD.
  - Fix applied: locate predefined scripts from `import.meta.url` by walking from the module directory, and add an external-CWD acceptance regression.
  - Scoped re-review by `Planck` reported the finding addressed and no new Critical or Important breakage.
- Task 9 code commit: `e53ca8e4dd894d41c2baac50a2ff95defef5de81` (`test: add deterministic mechanism demos`).
- Task 9 review fix commit: `6db286c0645a8981f61af542251867be5a4c5b40` (`fix: resolve demo scripts independent of cwd`).
- Verification:
  - `npm.cmd test -- tests/acceptance/mechanisms.test.ts`: exit 0, 6 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd test`: exit 0, 116 passed and 1 skipped.
  - `git diff --check e53ca8e4dd894d41c2baac50a2ff95defef5de81..HEAD`: exit 0.
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed during Task 9: none.

## 2026-08-04 - INTEGRATION-005 - Final Branch Review Fixes

- Final branch reviewer: `Arendt` (`019fca99-14cb-7ba3-956c-dbf922e7735c`) found three Important issues:
  - Cross-process approval recovery did not preserve `ScriptedMockLLM` provider cursor state when restarted from the same full script.
  - Approval snapshot handling could execute a pending action more than once and could delete a replacement snapshot for a later approval.
  - Repeated governance denials ignored no-progress stop decisions.
- Final fix implementer: `Beauvoir` (`019fcaa1-d44f-7590-9ff8-73466351b2c2`).
- First final fix commit: `8ac71bcf01dbafd0c0104d412f74c3b626081412` (`fix: harden approval recovery and no-progress handling`).
- First final fix verification:
  - `npm.cmd test -- tests/core/harnessCore.test.ts tests/llm/scriptedMock.test.ts tests/approvals/runSnapshotStore.test.ts`: exit 0, 22 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd run ci:offline`: exit 0, 121 passed and 1 skipped.
  - `git diff --check 5a600df..HEAD`: exit 0.
- Scoped re-reviewer: `Heisenberg` (`019fcaac-d89f-7ca3-9c7e-e5c4c96d6750`) reported the original three findings addressed, accepted the documented hard-crash after claim as a V0 at-most-once tradeoff, and found one new Important issue: stale approval retries could execute a later pending action under the same `runId`.
- Targeted follow-up fix commit: `73a1f16213a223b3a4b1507082d9a198e08effe0` (`fix: bind approval claims to pending generation`).
- Targeted fix verification:
  - `npm.cmd test -- tests/core/harnessCore.test.ts tests/approvals/runSnapshotStore.test.ts`: exit 0, 20 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd run ci:offline`: exit 0, 124 passed and 1 skipped.
  - `git diff --check 8ac71bcf01dbafd0c0104d412f74c3b626081412..HEAD`: exit 0.
- Final scoped re-review by `Heisenberg` reported the stale-approval P1 addressed and no new Critical or Important breakage.
- Residual note: hard process termination after exclusive claim acquisition is intentionally non-automatic in V0. Before snapshot consume, the snapshot and pending approval remain stored but a leftover claim may need explicit operator cleanup before retry; after snapshot consume and before or during approved-action dispatch, the action is not replayed to preserve at-most-once semantics.
- Cold-start boundary: no cold-start branch, cold-start commits, cherry-picks, copied files, or referenced cold-start implementation code were used.
- Manual/user modifications observed: final review findings were provided by subagents; no direct file edits by the human were observed.

## 2026-08-04 - REVIEWFIX-004 - PR #4 External Review Fixes

- Triggered skills: `superpowers:receiving-code-review`, `superpowers:test-driven-development`, `superpowers:requesting-code-review`, and `superpowers:verification-before-completion`.
- Human instruction: keep PR #4 open and fix external Important findings on `feature/integration`; do not merge and do not start delivery Tasks 10-17.
- PR #4 expected pre-fix head: `ccf9af6a490a9045b743fa1421408a745ef56256`.
- Important findings fixed:
  - Independent sequential `HarnessCore.run()` calls now reset feedback retry/no-progress state, while approval resume restores the pending run's persisted retry state.
  - Approval snapshots now include a no-secret runtime config identity, and approval resume validates it before snapshot consume or tool execution.
  - Approval continuation separates claim, load, validation, provider restore, consume, dispatch or rejection trace, post-consume status persistence, continuation, and release; pre-consume request errors preserve snapshot and pending approval state.
  - Duplicate, stale, runtime-mismatched, approval-store-unavailable, and provider-restore-failed approval requests are request-level errors and do not append `fatal_error` to the authoritative run trace.
  - Approval demo flow now uses `startDemoSession()` so pending approval runs can be approved or rejected after the start call returns; one-shot demo helpers reject pending approval scenarios.
  - Public approval API contract is `(runId, approvalId)` across Core, SPEC, PLAN, and future CLI/Web tasks; CLI/Web must use `RunResult.approvalId`, not private approval-store files.
  - Approved action no-progress writes one terminal approved trace entry containing `approvalState`, `feedbackResult`, and `stopReason`.
- Scoped reviewer: first attempt `Confucius` failed due model capacity and produced no review evidence.
- Scoped reviewer: `Darwin` (`019fcb08-f4ed-7232-97e7-7adcdc3d73aa`) found two additional Important issues: approval-store failure after consume could corrupt run state, and runtime identity used non-canonical paths when `HarnessCore` was composed directly.
- Scoped reviewer: `Ohm` (`019fcb11-dd0f-7703-8157-d9c2f23580b8`) found one additional Important issue: approval status update before snapshot consume still left a broken pending run when snapshot consume failed.
- Scoped reviewer: `Pasteur` (`019fcb17-e473-7520-8fbd-91b1aa86bf6b`) found two additional Important issues in the rollback variant, so the design was simplified to keep approval status pending until after snapshot consume.
- Scoped reviewer: `Franklin` (`019fcb1e-0dee-7e51-aa18-ddc16eebbd6d`) found one additional Important issue: relative scripted mock paths in runtime identity were resolved from process CWD instead of the canonical workspace root.
- Final scoped reviewer: `Hegel` (`019fcb24-1fbd-7710-a370-e96f055fcf77`) reported no Critical or Important findings and confirmed the PR #4 review fixes, docs, and test counts are consistent.
- Follow-up fixes:
  - Approval status persistence now happens after snapshot consume and run trace recording; persistence failure does not create a duplicate fatal terminal trace for the original run.
  - Snapshot consume failure is normalized as `approval_snapshot_unavailable`, preserves the pending approval state and snapshot, does not execute the action, and does not write fatal trace.
  - Runtime identity canonicalizes existing workspace and scripted mock paths with `realpathSync`; missing paths fall back to absolute lexical paths.
  - Relative scripted mock paths in runtime identity resolve from the canonical workspace root for direct `HarnessCore` composition.
- V0 tradeoff: hard process termination after exclusive claim acquisition is not automatically recovered. Before snapshot consume, snapshot and pending approval state remain but the leftover claim may require explicit operator cleanup; after snapshot consume and before or during approved-action dispatch, V0 does not replay the action in order to preserve at-most-once semantics.
- Review-fix TDD evidence:
  - Initial RED: `npm.cmd test -- tests/core/harnessCore.test.ts tests/approvals/runSnapshotStore.test.ts tests/acceptance/mechanisms.test.ts tests/feedback/engine.test.ts` failed before `src/feedback/engine.ts` and `startDemoSession()` existed.
  - Scoped-review RED: `npm.cmd test -- tests/core/harnessCore.test.ts` failed for approval status update failure after consume and symlinked runtime identity canonicalization.
  - Final GREEN: requested verification commands exited 0.
- Verification:
  - `npm.cmd test -- tests/core/harnessCore.test.ts`: exit 0, 27 passed.
  - `npm.cmd test -- tests/approvals/runSnapshotStore.test.ts`: exit 0, 6 passed.
  - `npm.cmd test -- tests/acceptance/mechanisms.test.ts`: exit 0, 6 passed.
  - `npm.cmd test -- tests/feedback/engine.test.ts`: exit 0, 2 passed.
  - `npm.cmd run ci:offline`: exit 0, 139 passed and 1 skipped.
  - `npm.cmd run typecheck`: exit 0.
  - `git diff --check`: exit 0 with CRLF warnings only.
- PR #4 external review fix commit: `e9e752dd6adeef782c0af3d0c4df8dc2542e9e6e` (`fix: address integration review findings`).
- Manual/user modifications observed: external review findings were provided by the human; no direct file edits by the human were observed.

## 2026-08-04 - REVIEWFIX-005 - PR #4 Terminal Approval and Runtime Identity Fixes

- Triggered skills: `superpowers:receiving-code-review` and `superpowers:test-driven-development`.
- Human instruction: keep PR #4 open and fix two external Important findings on `feature/integration`; do not merge and do not start delivery Tasks 10-17.
- Important findings fixed:
  - Duplicate approve/reject requests after an approval continuation has completed or rejected now fail as request-level `approval_not_pending` errors.
  - Pending approval with a missing snapshot now fails as request-level `approval_snapshot_unavailable`.
  - Approval request-level failures no longer append `fatal_error` to the authoritative run trace, return a new random `traceId`, or execute the pending tool.
  - Runtime config identity now includes `feedbackRetryPolicy`, canonical `memory.path`, canonical `trace.path`, and OpenAI-compatible `credentialRef` without storing raw credentials.
  - Equivalent relative or symlinked memory and trace paths canonicalize to matching identities.
- TDD evidence:
  - RED: `npm.cmd test -- tests/core/harnessCore.test.ts` failed with seven expected failures covering duplicate terminal approval/rejection, missing snapshot with pending approval, and the newly required runtime identity fields.
  - GREEN: `npm.cmd test -- tests/core/harnessCore.test.ts` passed with 35 tests after the implementation fix.
- V0 tradeoff restated: ordinary exceptions and request-level errors release the claim through the catch path, but hard process termination after exclusive claim acquisition cannot run cleanup. If it occurs before snapshot consume, snapshot and pending approval state remain with a possibly stale claim requiring explicit operator cleanup; if it occurs after snapshot consume and before or during approved-action dispatch, V0 does not automatically replay the action.
- Scoped reviewer: `Lovelace` (`019fcb79-306a-7553-a0dc-6976ccfce9bc`) reported no Critical or Important findings. One Minor docs ordering issue was fixed so SPEC/PLAN describe approval-record validation before snapshot load.
- Verification:
  - `npm.cmd test -- tests/core/harnessCore.test.ts`: exit 0, 35 passed.
  - `npm.cmd test -- tests/approvals/runSnapshotStore.test.ts`: exit 0, 6 passed.
  - `npm.cmd test -- tests/feedback/engine.test.ts`: exit 0, 2 passed.
  - `npm.cmd test -- tests/acceptance/mechanisms.test.ts`: exit 0, 6 passed.
  - `npm.cmd run ci:offline`: exit 0, 147 passed and 1 skipped.
  - `npm.cmd run typecheck`: exit 0.
  - `git diff --check`: exit 0 with CRLF warnings only.
- Review-fix commit: `43257b595607db3425ae5da641511712d86dbd7b` (`fix: harden approval resume identity`).
- Manual/user modifications observed: external review findings were provided by the human; no direct file edits by the human were observed.

## 2026-08-04 - DOCS-ONLY - PR #4 Crash Tradeoff Clarification

- Human instruction: code review has no new Critical or Important findings; perform only a docs-only tradeoff clarification before PR #4 enters merge gate.
- Files changed: `SPEC.md`, `PLAN.md`, `AGENT_LOG.md`, and PR #4 description only.
- Decision recorded:
  - Ordinary exceptions and request-level approval errors still release the exclusive claim through the catch path.
  - Hard process termination after exclusive claim acquisition is not automatically recovered in V0 because cleanup code cannot run.
  - If hard termination happens before snapshot consume, snapshot and pending approval state remain stored, but a leftover claim may require explicit operator cleanup before retry.
  - If hard termination happens after snapshot consume and before or during approved-action dispatch, V0 does not automatically replay the action to preserve at-most-once semantics.
  - Claim leases, TTL, PID checks, and automatic stale-claim recovery are out of scope for V0.
- Verification:
  - `git diff --check`: exit 0 with CRLF warnings only.
  - `git status --short`: only `AGENT_LOG.md`, `PLAN.md`, and `SPEC.md` modified before commit.
- Docs-only commit: `a3312aeaa432ad2150dfe0c00b1d969f4ab66488` (`docs: clarify approval crash tradeoff`).

## 2026-08-04 - Task 10 - Experimental OpenAI-Compatible Provider

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `30b08d8a48b0c1748b2e2712ab07c907e0abdd2c`.
- Implementer: `Rawls` (`019fcbb1-3b67-7e50-a3f7-445c02a235c3`).
- Scope: Task 10 only, covering an experimental OpenAI-compatible `LLMProvider` with injected mock HTTP transport, single-turn non-streaming request conversion, response conversion to `LlmOutput`, fixed timeout, and basic normalized errors.
- TDD evidence:
  - RED: `npm.cmd test -- tests/provider/openaiCompatible.test.ts` failed before `src/llm/openaiCompatible.ts` existed.
  - GREEN: `npm.cmd test -- tests/provider/openaiCompatible.test.ts` passed with 6 tests; `npm.cmd run typecheck` passed.
- Task reviewer: `Ampere` (`019fcbbb-dd39-7ea2-81bd-57b7d9653218`) found no Critical findings and one Important test-quality issue: secret-leak tests did not inject credential-bearing failures.
- Fix round 1:
  - Added credential-bearing HTTP and transport failure fixtures.
  - Normalized provider-shaped transport errors without preserving credential-bearing messages.
  - Replaced timing-dependent timeout coverage with fake timers.
  - Expanded malformed response coverage to include missing `message` as well as missing `action`.
- Scoped re-reviewer: `Halley` (`019fcbc2-d41c-7b40-a07e-01676f641c33`) marked all findings ADDRESSED and found no new Critical or Important breakage.
- Verification:
  - `npm.cmd test -- tests/provider/openaiCompatible.test.ts`: exit 0, 6 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `git diff --check`: exit 0.
  - `npm.cmd test`: exit 0, 153 passed and 1 skipped.
- Commits:
  - `dc6e53e67a9eee323bab4b02e73d87b2317192e3` (`feat: add experimental openai provider`).
  - `ad09b8bc21b4a233054344e50be218cee502b98e` (`fix: normalize openai transport errors`).
- Manual/user modifications observed: none.

## 2026-08-04 - Task 11 - CredentialStore and First-Run Credential Flow

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `4961e594e4e22958ee5936c3115678d7e6142c8e`.
- Implementer: `Plato` (`019fcbc7-6012-7c51-914a-746d98ffc122`).
- Scope: Task 11 only, covering `CredentialStore`, lazy OS keychain adapter boundary, environment and `.env` fallbacks, and reusable first-run credential flow helpers for later CLI wiring.
- TDD evidence:
  - RED: `npm.cmd test -- tests/credentials/credentials.test.ts` failed before credential modules existed.
  - GREEN: focused credential tests passed; `npm.cmd run ci:offline` passed with 159 tests and 1 skipped after initial implementation.
- Task reviewer: `Goodall` (`019fcbcd-8f71-79d0-b15e-5370966af83a`) found three Important issues: fallback did not occur when keychain failed, lazy-load coverage only proved injected loader behavior, and public status exposed backing source.
- Fix round 1:
  - Keychain load/read failures now continue to environment and `.env` fallback.
  - Default mock-only lazy-load coverage now fails if `osKeychain` or `keytar` import/initialize.
  - Public credential status and first-run results expose only present/missing or required status, not backing source.
- Scoped re-reviewer: `Pascal` (`019fcbd3-8988-7571-822e-f49595ede569`) marked all findings ADDRESSED and found no new Critical or Important breakage.
- Verification:
  - `npm.cmd test -- tests/credentials/credentials.test.ts`: exit 0, 8 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd run ci:offline`: exit 0, 161 passed and 1 skipped.
  - `git diff --check`: exit 0.
- Commits:
  - `4be2d88cf497987db5ef5994128285a8a2d4f8e5` (`feat: add credential store`).
  - `d94d82dc8636ec4ca419d92e5e3677673db650a1` (`fix: fall back when keychain unavailable`).
- Manual/user modifications observed: none.

## 2026-08-04 - Task 12 - Functional CLI

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `14d796be25de203a938db24a311acd63d319b609`.
- Implementer: `Cicero` (`019fcbd8-30bb-7772-a30c-0f5f3dbcb683`).
- Scope: Task 12 only, covering Commander CLI commands for run, demo, trace, config validation, provider check, credential set/status/clear, approval/rejection, version output, stable exit codes, and real module wiring with injectable test seams.
- TDD evidence:
  - RED: `npm.cmd test -- tests/cli/cli.test.ts` failed before `src/cli/index.ts` existed.
  - GREEN: initial CLI tests passed with 9 tests; `npm.cmd run build:server` passed.
- Task reviewer: `Boyle` (`019fcbe1-cc85-7902-9ba7-690c75252df5`) found two Important issues and two Minors: unknown commands exited 0, credential storage errors could echo a secret, help returned usage failure, and command-interface coverage was thin.
- Fix round 1:
  - Unknown commands return usage exit code 2.
  - Credential command storage failures use generic output and do not echo submitted secrets.
  - `--help` returns 0.
  - Tests cover credential status/clear, successful provider checks, hidden prompt use, and command-interface exits.
- Scoped re-reviewer: `Banach` (`019fcbe7-c83f-79f3-9ffa-3d59f879679f`) marked original findings addressed and found one new Important: positional `--help` after `--` could still force exit 0.
- Fix round 2:
  - Removed raw argv help detection so only Commander help/version exits are successful.
  - Added regression for `run --config missing-config.json -- --help` preserving configuration failure exit 2.
- Scoped re-reviewer: `Poincare` (`019fcbec-4c25-7ec3-8d78-b8a83d692366`) marked the fix ADDRESSED and found no new Critical or Important breakage.
- Verification:
  - `npm.cmd test -- tests/cli/cli.test.ts`: exit 0, 14 passed.
  - `npm.cmd run build:server`: exit 0.
  - `npm.cmd test`: exit 0, 175 passed and 1 skipped.
  - `git diff --check`: exit 0.
- Commits:
  - `b3f8f9b083b6c4767199f2a317ef46ab292c0a6b` (`feat: add functional cli`).
  - `ff6bcef63e6c06838a31aba48b6bba608d45b809` (`fix: harden cli exit and credential handling`).
  - `340b1aff2766e6f3d03b9e46c1a6e149b8f52b5d` (`fix: preserve cli failures after option terminator`).
- Manual/user modifications observed: none.

## 2026-08-04 - Task 13 - Fastify Web API

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `fafe29f38f8456b5e488e7677dfb7d3f79d73ba9`.
- Implementer: `Erdos` (`019fcbef-e8f0-7a61-93d0-9d4fcd41de15`).
- Scope: Task 13 only, covering Fastify `createServer()`, `/healthz`, scenario listing, mock demo runs, run trace lookup, approval/reject endpoints with public `approvalId`, public-demo input rejection, static serving from `dist/web` when present, and `start.ts`.
- TDD evidence:
  - RED: `npm.cmd test -- tests/web/server.test.ts tests/web/publicMode.test.ts` failed before `src/web/server.ts` existed.
  - GREEN: focused web tests passed with 12 tests; `npm.cmd run build:server` passed.
- Task reviewer: `Kepler` (`019fcbfa-0bc3-7e80-a39a-481a5f44a3f8`) found two Important issues: structured approval errors were hidden as HTTP 500 and `.superpowers/sdd/PLAN/task-13-report.md` had been committed.
- Fix round 1:
  - Approval request errors now map to stable public error codes and 409 or 503 responses.
  - The accidentally tracked SDD scratch artifact was removed from the repository through a normal commit while the local ignored report remains available.
- Scoped re-reviewer: `Socrates` (`019fcc00-5417-79f2-9a0a-bb30abbc2a6b`) marked both findings ADDRESSED and found no new Critical or Important breakage.
- Verification:
  - `npm.cmd test -- tests/web/server.test.ts tests/web/publicMode.test.ts`: exit 0, 14 passed.
  - `npm.cmd run build:server`: exit 0.
  - `npm.cmd run ci:offline`: exit 0, 189 passed and 1 skipped.
  - `git diff --check`: exit 0.
- Commits:
  - `1d4854fab5cccd012814a9ea3917be5f93748178` (`feat: add web api`).
  - `1c962b5` (`docs: add task 13 report`).
  - `5634b606f837e5990dd42773ef3dbf42d1fc2641` (`fix: expose approval errors`).
- Manual/user modifications observed: none.

## 2026-08-04 - Task 14 - React WebUI

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `e68607ef0c951cf7efaf29aa5d3a9d051c1da271`.
- Implementer: `Linnaeus` (`019fcc04-f165-7773-a85f-2b51cd2f4cfe`).
- Scope: Task 14 only, covering Vite React entrypoint, one operational API-backed WebUI screen, scenario selection, run display, trace rows, feedback classification, stop reason, and pending approve/reject controls.
- TDD evidence:
  - RED: `npm.cmd test -- tests/web/webui.test.ts` failed before `src/web/app/App.tsx` existed.
  - GREEN: focused WebUI test passed; `npm.cmd run build:web` and `npm.cmd run typecheck` passed.
- Task reviewer: `Descartes` (`019fcc0e-41fc-77b3-b288-60f660338101`) found two Important issues: approval controls stayed enabled in flight, and tests did not click approve/reject or verify API requests and refreshed state.
- Fix round 1:
  - Approve/reject controls are disabled while either approval request is in flight.
  - React Testing Library tests click approve and reject, assert `approvalId` request payloads, and verify refreshed status/trace.
- Scoped re-reviewer: `Kuhn` (`019fcc13-cecb-74c3-845a-ec45908a6158`) marked both findings ADDRESSED and found no new Critical or Important breakage.
- Verification:
  - `npm.cmd test -- tests/web/webui.test.ts`: exit 0, 3 passed.
  - `npm.cmd run build:web`: exit 0 with non-failing Vite `outDir` warning.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd test`: exit 0, 192 passed and 1 skipped.
  - `git diff --check`: exit 0.
- Commits:
  - `3cca93e32bca75d39ced4edb8fd4a7f3101a0936` (`feat: add webui screen`).
  - `fdace666c7f9522288a44a6a17e244f0e03fa214` (`fix: guard pending web approvals`).
- Accepted note: Vite emits a non-failing warning because required `dist/web` output is outside the app root and is not emptied automatically.
- Manual/user modifications observed: none.

## 2026-08-04 - Task 15 - Windows Single-File Binary

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `a27d1e19769d3f4f337ba09bc9ede99357c5d759`.
- Implementer: `Dalton` (`019fcc18-3bce-7731-8a9c-7672fd592ea4`).
- Scope: Task 15 only, covering `@yao-pkg/pkg` Windows x64 binary packaging, `node22-win-x64`, output `artifacts/nju-agent-harness-win-x64.exe`, keytar native asset packaging, demo script assets, and future Windows CI smoke command list.
- TDD evidence:
  - RED: `npm.cmd test -- tests/packaging/binary.test.ts` failed before `scripts/build-binary.mjs` existed.
  - Additional RED: binary `demo guardrail-block` smoke failed before mock script JSON assets were included in pkg assets.
  - GREEN: packaging tests passed; `npm.cmd run build:binary` produced the Windows x64 executable; binary `--version` and `demo guardrail-block` smokes passed.
- Task reviewer: `Dirac` (`019fcc2d-88f4-7eb0-88ac-10ae895ef8d0`) found one Important issue: native-addon coverage matched a comment instead of real `package.json` `pkg.assets`.
- Fix round 1:
  - Packaging test now parses `package.json` and asserts the real `pkg.assets` includes `node_modules/keytar/build/Release/keytar.node`.
- Scoped re-reviewer: `Lorentz` (`019fcc35-fdf2-7f21-8aff-037f64a463b5`) marked the finding ADDRESSED and found no new Critical or Important breakage.
- Verification:
  - `npm.cmd test -- tests/packaging/binary.test.ts`: exit 0, 3 passed.
  - `npm.cmd test -- tests/credentials/credentials.test.ts`: exit 0, 8 passed.
  - `npm.cmd run typecheck`: exit 0.
  - `npm.cmd test`: exit 0, 195 passed and 1 skipped.
  - `npm.cmd run build:binary`: exit 0 after permitting pkg runtime/cache download.
  - Binary `--version`: exit 0, `0.1.0`.
  - Binary `demo guardrail-block`: exit 4 as expected for guardrail-block scenario.
- Accepted environment limitation: credential set/status/clear smoke was blocked by this host's Windows keychain logon-session error, reproduced outside the binary; this was reviewed as an environment limitation, not a pkg-specific failure. Future interactive Windows CI should run the listed credential lifecycle smoke.
- Commits:
  - `066c1890e69c80dbac938f443a1729b1e2af1cc1` (`chore: add windows binary packaging`).
  - `e2a5347a64a45e1afd2dbc21449fd66d31e3c8bb` (`test: verify keytar packaging asset`).
- Manual/user modifications observed: none.

## 2026-08-04 - Task 16 - Docker and Render Public Demo Path

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `9e163b77d1f4f5e1aa18a382c6d77cab3f8053f5`.
- Implementer: `Pauli` (`019fcc3a-1a51-70c2-8c66-7576f61bd261`).
- Scope: Task 16 only, covering Docker source build, Web service startup on `$PORT`, `MOCK_ONLY=true`, `render.yaml` public-demo service configuration, Docker smoke script, and README Docker/Render instructions.
- TDD evidence:
  - RED: `npm.cmd test -- tests/packaging/docker.test.ts` failed before Docker/Render packaging files existed.
  - GREEN: packaging tests passed after adding Dockerfile, Render config, smoke script, and README deployment guidance.
- Task reviewer: `Ptolemy` (`019fcc52-aa61-7db1-aedb-b5678fd7e4b8`) found one Important issue: Docker `COPY . .` had no `.dockerignore`, so local secrets, host dependencies, runtime traces/state, and build artifacts could be copied into the image. Reviewer also noted a Minor smoke-script improvement for exact `/healthz` 200 and bounded readiness.
- Fix round 1:
  - Added `.dockerignore` exclusions for `.git`, host `node_modules`, `.env*`, credential stores, key/certificate files, runtime `.harness` state, trace/build/artifact output, and local tooling caches.
  - Hardened `scripts/docker-smoke.sh` with a bounded 30-attempt readiness loop and exact HTTP 200 `/healthz` check before exercising the predefined demo API.
- Scoped re-reviewer: `Euler` (`019fcc5f-03ae-7f23-ae2d-b3472262afd9`) found no Critical or Important findings and confirmed both previous findings fixed.
- Verification:
  - `npm.cmd test -- tests/packaging/docker.test.ts`: exit 0, 4 passed.
  - Focused Web suite: exit 0, 18 passed.
  - `npm.cmd run build`: exit 0.
  - `npm.cmd run typecheck`: exit 0.
  - Docker build/run smoke was not executed locally because Docker/POSIX `sh` was unavailable in this environment; the smoke path is covered by deterministic packaging tests and remains a Task 17 final delivery verification item.
- Commits:
  - `9e4a5be73de15c42329730bfede6dcca98810905` (`chore: add docker render path`).
  - `bb73fc4fed7a70be96c5c693e67b536b264d2ec9` (`chore: harden docker demo packaging`).
- Accepted note: `.dockerignore` may later add uncommon credential bundle extensions such as `.p12` or `.pfx`; this is not required for V0.
- Manual/user modifications observed: none.

## 2026-08-04 - Task 17 - Dual CI and Final Delivery Gate

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `9181964`.
- Scope: Task 17 only, covering GitHub Actions, NJU GitLab CI, README delivery sections, final CI/CD evidence placeholders, reflection skeleton, deterministic demo CI script, and final delivery gate documentation.
- TDD evidence:
  - RED: `npm.cmd test -- tests/ci tests/docs` failed with 6 expected failures because `.github/workflows/ci.yml`, `.gitlab-ci.yml`, `docs/verification/ci.md`, `REFLECTION.md`, and required README delivery sections were absent or incomplete.
  - GREEN: `npm.cmd test -- tests/ci tests/docs` passed with 6 tests after adding the delivery CI/docs surface.
- Implementation notes:
  - GitHub Actions runs `npm ci`, `npm run ci:offline`, deterministic demos, Docker build, and a Windows binary artifact job with smoke commands and artifact upload.
  - NJU GitLab CI includes `unit-test`, calls the same offline and deterministic demo scripts, and documents that Windows artifact production is covered by GitHub Actions when no Windows runner is available.
  - Final evidence fields were explicitly marked as pending; no external GitHub Actions, NJU GitLab, or Render URLs were invented.
  - `REFLECTION.md` is a skeleton only and states that the 1500-2500 Chinese-character body must be student-authored.
  - `vitest.config.ts` now disables file parallelism so full-suite command-timeout tests remain deterministic under CI load; harness behavior was not changed.
- Verification:
  - `npm.cmd test -- tests/ci tests/docs`: exit 0, 6 passed.
  - `npm.cmd run demo:deterministic`: exit 0.
  - `npm.cmd run build`: exit 0 with the known non-failing Vite outDir warning.
  - `npm.cmd run ci:offline`: exit 0, 205 passed and 1 skipped.
  - `npm.cmd run build:binary`: exit 0 and produced `artifacts/nju-agent-harness-win-x64.exe`.
  - Binary `--version`: exit 0, `0.1.0`.
  - Binary `demo guardrail-block`: exit 4 as expected for guardrail-block smoke.
  - Docker runtime smoke was not executed because `docker` is not installed on this host.
- Task reviewer: `Bernoulli` (`019fcc6f-b4f7-7dd0-bc6e-b14f726d4794`) found one Important issue: Windows binary smoke did not check the `--version` and `config validate` exit codes, so later expected non-zero checks could mask failures.
- Fix round 1:
  - Added RED CI coverage for explicit `$LASTEXITCODE` assertions after every Windows binary smoke command.
  - Added explicit GitHub Actions exit-code checks for `--version`, `config validate`, expected guardrail-block denial, and expected missing credential status.
  - Added GitLab Docker-in-Docker connection variables and README documentation of expected smoke exit codes.
  - Focused verification: `npm.cmd test -- tests/ci tests/docs` passed with 6 tests; `git diff --check` passed with only CRLF warnings.
- Commits:
  - `fae9940939c24ce5c2c04837bd4c180d9fd7fce8` (`docs: add ci evidence and final delivery gate`).
  - `0e7e35d095bff29e90d7a7dfbdb2e3805d99a1b8` (`fix: harden delivery ci smoke checks`).
- Final branch reviewer: `Avicenna` (`019fcc79-658b-77a1-92ff-58313408adb0`) found one Important issue: CLI composition resolved the OpenAI-compatible credential only for the provider, not for `JsonTraceStore`, allowing parsed LLM message/action strings containing the secret to be persisted without configured-secret redaction.
- Final review fix round 1:
  - Added RED CLI regression proving a real-provider credential echoed by the model leaked into persisted traces before the fix.
  - Default CLI composition now resolves the provider secret through `CredentialStore` and passes the same secret list to `JsonTraceStore`; raw provider payload, parsed decision message, and parsed action summaries are redacted consistently in trace persistence.
  - Focused verification: `npm.cmd test -- tests/cli/cli.test.ts tests/provider/openaiCompatible.test.ts tests/trace/trace.test.ts` passed with 26 tests; `npm.cmd run typecheck` passed; `git diff --check` passed with only CRLF warnings.
- Scoped re-reviewer: `Newton` (`019fcc82-d4ae-7261-8130-920dd765005a`) found one follow-up Important issue: the same parsed real-provider secret could still persist in memory checkpoints and approval snapshots.
- Final review fix round 2:
  - Extended configured-secret redaction to `JsonMemoryStore` and `FileRunSnapshotStore`.
  - Added RED coverage proving credentials are redacted from `.harness/memory.json` and `.harness/runs/<runId>.json` pending approval snapshots.
  - Focused verification: `npm.cmd test -- tests/cli/cli.test.ts tests/provider/openaiCompatible.test.ts tests/trace/trace.test.ts tests/memory/memory.test.ts tests/approvals/runSnapshotStore.test.ts` passed with 38 tests; `npm.cmd run typecheck` passed; `git diff --check` passed with only CRLF warnings.
- Scoped re-reviewer: `Jason` (`019fcc89-aed9-7b51-b652-32146e6fcb62`) found two further Important issues: CLI `RunResult` output could still print parsed provider secrets, and the pending snapshot test did not prove a model-controlled persisted-field leak.
- Final review fix round 3:
  - CLI `run` and approval JSON output now redacts with the same resolved provider secret list before writing to terminal output.
  - Pending snapshot regression now places the secret inside the persisted pending action command, proving snapshot-store redaction covers model-controlled persisted fields.
  - Focused verification: `npm.cmd test -- tests/cli/cli.test.ts tests/provider/openaiCompatible.test.ts tests/trace/trace.test.ts tests/memory/memory.test.ts tests/approvals/runSnapshotStore.test.ts` passed with 38 tests; `npm.cmd run typecheck` passed; `git diff --check` passed with only CRLF warnings.
- Scoped re-reviewer: `Averroes` (`019fcc8e-d091-7001-aac1-0d27f04e5438`) found two further Important issues: approval records still persisted model-controlled secrets, and field-name redaction hid non-secret `credentialRef`, breaking OpenAI-compatible approval resume runtime identity.
- Final review fix round 4:
  - Added RED coverage for approval record redaction and snapshot `credentialRef` preservation.
  - `FileApprovalStore` now redacts configured secret values, and field-name redaction no longer treats `credentialRef` metadata as a secret field.
  - Focused verification: `npm.cmd test -- tests/approvals/runSnapshotStore.test.ts tests/cli/cli.test.ts tests/trace/trace.test.ts tests/provider/openaiCompatible.test.ts tests/memory/memory.test.ts` passed with 40 tests; `npm.cmd run typecheck` passed; `git diff --check` passed with only CRLF warnings.
- Final review fix commit:
  - `f7dea6ef2c60d95291490352da15a15b5c299248` (`fix: redact real provider secrets in cli traces`).
  - `52c2433952ce995dbb7ad76684c5031087e1bf8d` (`fix: redact provider secrets from runtime stores`).
  - `df6e60099e9fa16385b3065015141137a090eb3c` (`fix: redact provider secrets from cli output`).
  - `dbf55e71d9d0d834694c85c64e2247ea700ab34f` (`fix: redact approval records without breaking identity`).
- Manual/user modifications observed: none.

## 2026-08-04 - Delivery Pre-PR Review Fix

- Branch/worktree: `feature/delivery` at `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`.
- Baseline: `ea143945c98fdd5e140939afead3640a1d2a331b`.
- Scope: final pre-PR review-fix loop only.
- SHA correction:
  - Verified `f7dea6e` as `f7dea6ef2c60d95291490352da15a15b5c299248`.
  - Verified `52c2433` as `52c2433952ce995dbb7ad76684c5031087e1bf8d`.
  - Verified `df6e600` as `df6e60099e9fa16385b3065015141137a090eb3c`.
  - Verified `dbf55e7` as `dbf55e71d9d0d834694c85c64e2247ea700ab34f`.
- TDD evidence:
  - RED provider test proved timeout did not pass or abort an `AbortSignal`.
  - RED CLI/default transport test proved a non-JSON HTTP 500 was misclassified as transport failure.
  - RED CLI tests proved secret-bearing pending executable state was being persisted as a redacted command and ordinary real-provider approval resume still needed explicit protection.
- Fixes:
  - `OpenAICompatibleRequest` now carries `signal`; each provider call owns an `AbortController`, and timeout aborts the in-flight transport.
  - Default fetch transport forwards `signal`, reads body text safely, tolerates non-JSON error bodies, and preserves HTTP status classification.
  - Pending approval state containing configured provider secret values fails closed before approval/snapshot persistence; V0 does not persist or execute `[REDACTED]` replacement actions.
  - Non-secret `credentialRef` remains available as runtime identity metadata.
- Focused verification:
  - `npm.cmd test -- tests/provider/openaiCompatible.test.ts`: exit 0, 6 passed.
  - `npm.cmd test -- tests/cli/cli.test.ts`: exit 0, 18 passed.
  - `npm.cmd test -- tests/approvals/runSnapshotStore.test.ts`: exit 0, 8 passed.
  - `npm.cmd test -- tests/core/harnessCore.test.ts`: exit 0, 35 passed.
  - `npm.cmd test -- tests/trace/trace.test.ts tests/memory/memory.test.ts`: exit 0, 10 passed.
  - `npm.cmd run typecheck`: exit 0.
- Implementation fix commit:
  - `f66325439eeb6e72a574c6b23c6713a07ad28831` (`fix: harden provider timeout and pending secret safety`).
- Scoped reviewer: `Gauss` (`019fcd0a-ce1b-7970-88ae-e3fcb439aa9b`) found one Important issue: when the provider secret appeared only in snapshot-only fields such as saved context, `waitForApproval()` could save an approval record before snapshot persistence failed.
- Fix round 1:
  - Added RED coverage where the configured secret appears in the pending run goal/context while the approval action and reason remain safe.
  - `waitForApproval()` now saves/verifies the snapshot before writing the approval record, and deletes the snapshot if later approval persistence fails.
  - Focused verification: `npm.cmd test -- tests/cli/cli.test.ts` passed with 18 tests; `npm.cmd test -- tests/core/harnessCore.test.ts` passed with 35 tests; `npm.cmd test -- tests/approvals/runSnapshotStore.test.ts` passed with 8 tests.
- Scoped review fix commit:
  - `5ed0d2e416d741882fb5f6fbae232b251d7b1496` (`fix: prevent partial pending approval persistence`).
- Full-suite stability fix:
  - Observed `npm.cmd run ci:offline` fail once after focused tests passed because the slow jsdom WebUI project could not start a worker before timeout and one web server health check starved under full-suite load.
  - RED: `npm.cmd test -- tests/ci/ci.test.ts` failed until `vitest.config.ts` explicitly set `maxWorkers: 1`.
  - Fix: keep `fileParallelism: false` and add `maxWorkers: 1` so the offline suite runs deterministically with a single Vitest worker across local and CI environments.
  - Verification: `npm.cmd test -- tests/ci/ci.test.ts` passed with 3 tests; `npm.cmd run typecheck` passed; `npm.cmd run ci:offline` passed with 212 tests and 1 skipped.
- Manual/user modifications observed: none.

## 2026-08-05 — DELIVERY-001 — Final Delivery Gate: GitLab DinD Removal and Contract Sync

- Triggered skills: `superpowers:executing-plans`, `superpowers:brainstorming`.
- Repository: `feature/delivery` at `b7102c9`.
- Task: Phase 1 of the final delivery gate — GitLab CI fix, contract sync, test verification, PR #5 update, merge into `main`, and post-merge verification.
- Scope: Phase 1A through 1F. Render deployment deferred to human operator.

### Phase 1A: Current State Audit

- Branch: `feature/delivery`, HEAD: `b7102c9` (`test:change citest`).
- Remotes: `origin` (GitHub `Dufunare/NJU-AgentHarness`), `nju` (NJU GitLab `Funare/nju-agentharness`).
- `gh` CLI not available in this environment; PR operations will be manual.
- Working tree: clean.
- Prior commit `ae2a74f` had already removed the GitLab Docker job from `.gitlab-ci.yml`.
- `tests/ci/ci.test.ts` already asserted `.gitlab-ci.yml` does not contain `docker:27-dind` or `DOCKER_HOST`.

### Phase 1A Audit Findings

Files already synced with the new reality:
- `.gitlab-ci.yml`: Clean, no DinD, only `unit-test`.
- `.github/workflows/ci.yml`: Offline, Docker, Windows binary/smoke/artifact.
- `tests/ci/ci.test.ts`: Correctly asserts GitLab has `unit-test` and no DinD.
- `tests/packaging/docker.test.ts`: Correct.
- `tests/docs/readme.test.ts`: Correctly allows pending placeholders.
- `Dockerfile`, `render.yaml`: Correct.

Files needing fix:
- `.gitlab-ci.yml`: Unused `package` stage still present.
- `SPEC.md` §15: Still said "GitLab CI runs the same offline tests and Docker build path."
- `PLAN.md`: No post-completion record of the GitLab DinD decision.
- `SPEC_PROCESS.md`: No post-spec revision record.
- `AGENT_LOG.md`: No log entry for this round.
- `README.md`: CI section not explicit about platform division.
- `docs/verification/ci.md`: NJU GitLab pipeline evidence still pending.

### Phase 1B: Fixes Applied

1. **`.gitlab-ci.yml`**: Removed unused `package` stage. Final structure:
   ```yaml
   stages:
     - test
   default:
     image: node:22-bookworm
     before_script:
       - npm ci
   unit-test:
     stage: test
     script:
       - npm run ci:offline
       - npm run demo:deterministic
   ```

2. **`SPEC.md` §15**: Revised CI requirements. GitLab no longer required to run Docker build. GitHub Actions covers Docker build, Windows binary, and artifact upload. Both platforms run the same offline test gate and deterministic demos.

3. **`PLAN.md`**: Appended Task 17 post-completion section documenting the GitLab DinD failure root cause (mount permission denied on shared runner without privileged capability), the human decision to contract GitLab scope, and the RED/GREEN contract verification.

4. **`SPEC_PROCESS.md`**: Added post-spec revision section documenting the dual CI Docker responsibility reallocation, the real-environment constraint, and the rationale that this is a revision driven by real constraints, not a cover-up.

5. **`README.md`**: Revised CI section to explicitly describe platform responsibilities. Added credential management CLI command documentation (`set`, `status`, `clear`).

6. **`docs/verification/ci.md`**: Updated to document current NJU GitLab pipeline status.

### Phase 1B: Test Verification

- `tests/ci/ci.test.ts`: Already aligned — tests that GitLab CI has `unit-test` and does NOT contain `docker:27-dind` or `DOCKER_HOST`.
- `tests/docs/readme.test.ts`: Already aligned — allows pending placeholders and requires evidence document fields.
- `tests/packaging/docker.test.ts`: Already aligned — tests Dockerfile, render.yaml, .dockerignore, and smoke script.

### Remaining Pending

- Render deployment and `/healthz` verification.
- Render predefined public demo verification.
- Student-authored `REFLECTION.md` body (1500-2500 Chinese characters).
- Final evidence commit with real Render URL.
- Final matching GitHub Actions and NJU GitLab pipelines for the evidence commit.
- Manual/user modifications observed: none during this phase.

## 2026-08-05 — DELIVERY-002 — Render Deployment Evidence and Evaluator Guide

- Triggered skills: `superpowers:brainstorming`, `superpowers:executing-plans`.
- Branch: `docs/render-evidence` (worktree from `main` at `5ff9b45`).
- Scope: All 8 parts — course requirement audit, Render verification, example config fix, README evaluator guide, design doc sync, test sync, verification, commit/PR.

### Part 1: Course Requirement Audit

- Read both course reference files: `docs/reference/general demand.md` and `docs/reference/AI4SE_Final_Project_A_Coding_Agent_Harness.md`.
- Created `docs/verification/final-checklist.md` with 28-item compliance matrix.
- 26/28 PASS, 1 PARTIAL (GitLab pipeline URL), 1 PENDING (REFLECTION.md body).

### Part 2: Render Public WebUI Verification

- All 14 API tests executed against `https://nju-agentharness-demo.onrender.com/`:
  - `GET /`: HTTP 200, `text/html`
  - `GET /healthz`: HTTP 200, `{"status":"ok"}`
  - `GET /api/scenarios`: HTTP 200, exactly 4 scenarios
  - `POST /api/run-demo` guardrail-block: HTTP 200, `guardrail_blocked`, 2 rounds
  - `POST /api/run-demo` feedback-correction: HTTP 200, feedback chain complete, 4 rounds
  - `POST /api/run-demo` no-progress: HTTP 200, `no_progress` stop, 2 rounds
  - `POST /api/run-demo` approval-flow + approve: HTTP 200, same `runId`/`traceId`, action executed once
  - `POST /api/run-demo` approval-flow + reject: HTTP 200, same `runId`/`traceId`, action NOT executed
  - 6 invalid input variants: all HTTP 400, `{"error":"invalid_request"}`
- Evidence written to `docs/verification/render.md`.
- Render deploy SHA: pending (requires human to read from Render Dashboard).

### Part 3: Example Config Fix

- **Defect:** `harness.config.example.json` referenced `examples/mock-script.json` which did not exist.
- **Fix:** Created `examples/mock-scripts/basic-run.json` — two-round scripted mock that reads `README.md` and completes.
- **Config update:** Changed `mockScriptPath` to `examples/mock-scripts/basic-run.json`.
- **TDD evidence:**
  - Added 2 tests to `tests/config/config.test.ts`: mock script existence check, full `harness run` execution.
  - GREEN: 13 tests passed (11 existing + 2 new).

### Part 4: README Evaluator Guide

- Added Evaluator Quick Start at top with public URL and 5-minute audit path.
- Added complete CLI command reference (10 commands, exit codes table).
- Added demo scenarios table with mechanisms and expected outcomes.
- Added configuration reference (16 fields, scripted mock example, OpenAI-compatible example, credential naming convention).
- Expanded WebUI section: public URL, local start, API endpoints table, security boundaries, free instance notes.
- Expanded Distribution: GitHub Actions artifact download, source build, Docker as secondary path.
- Split dependency licenses into Runtime / Web Build / Test / Packaging with actual license metadata from installed packages.

### Part 5: Design and Process Doc Sync

- `SPEC.md`: Replaced all "temporary" references with deployed service references. Updated README acceptance criteria.
- `PLAN.md`: Appended Task 17 Render Evidence and Evaluator Guide section.
- `SPEC_PROCESS.md`: Added post-implementation revision section documenting the example config defect and README transformation.
- `AGENT_LOG.md` (this entry): Records the full DELIVERY-002 process.
- `docs/verification/ci.md`: Updated with Render URL, `/healthz`, scenario validation, approval validation, invalid-input validation. GitLab URL, final CI, reflection remain pending.

### Part 6: Test Sync

- `tests/docs/readme.test.ts`: Updated to verify real Render URL, evaluator quick start, `render.md`, `final-checklist.md`, CLI commands, demo scenarios, WebUI/API usage, artifact acquisition, security/known limits. No longer enforces global placeholder. NJU GitLab URL, reflection, final CI remain separately scoped.

### Part 7: Verification

- `npm test -- tests/docs/readme.test.ts`: PASS
- `npm test -- tests/ci/ci.test.ts tests/packaging/docker.test.ts`: PASS
- `npm run typecheck`: PASS
- `npm run ci:offline`: PASS (23 files, 214+ tests)
- `npm run demo:deterministic`: PASS
- `npm run build`: PASS
- `npm run build:binary`: PASS
- Binary: PE32+, 76+ MB, SHA-256 recorded
- `git diff --check`: PASS

### Remaining Pending

- Student-authored `REFLECTION.md` body.
- Final GitHub Actions + NJU GitLab CI both PASS on evidence commit.
- Manual/user modifications observed: none during this phase.

## 2026-08-05 — DELIVERY-003 / FINAL-EVIDENCE — Final Evidence Reconciliation and Closeout

- Triggered skills: `superpowers:using-git-worktrees`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`, `superpowers:requesting-code-review`, `superpowers:finishing-a-development-branch`.
- Branch: `docs/final-evidence` (worktree from `origin/main` at `07e7976...`).
- Candidate commit: `07e7976942f54db3e0206bde6c1608474b9e92d9`.

### Evidence Verification

**GitHub Actions (run #30994601454):**
- Verified via GitHub API: conclusion = success, headBranch = main, headSha = `07e7976...`.
- All 3 jobs PASS: Offline tests and demos, Docker build, Windows binary artifact.

**NJU GitLab (pipeline #317991):**
- Pipeline URL and PASS status human-confirmed by student in authenticated NJU GitLab UI.
- `unit-test` job: PASS.
- `origin/main` = `nju/main` = `07e7976...` — commit match confirmed via git refs.

**GitHub Release (1.0):**
- Verified via API: not draft, not prerelease, target = main.
- Asset downloaded and hashed: `nju-agent-harness-win-x64.exe`, 76,950,832 bytes, SHA-256 `B23EA583...`, PE32+ x86-64.

**Render:**
- Health check: HTTP 200, `{"status":"ok"}`.
- Scenarios: HTTP 200, 4 scenarios.
- Deploy SHA `07e7976...` human-confirmed from Render Dashboard.

### TDD: finalEvidence.test.ts

- RED: 18 of 26 assertions failed before document updates (full SHA missing in final-checklist.md, ci.md test assertions used old labels).
- Fixed: `docs/verification/final-checklist.md` → full SHA `07e7976942f54db3e0206bde6c1608474b9e92d9`. `tests/docs/readme.test.ts` ci.md test → updated to check new restructured headings and real URLs.
- GREEN: 26/26 tests pass after fixes.

### Documentation Fixes

- `docs/verification/ci.md`: Full restructure around runtime-verified candidate. Removed stale branch evidence and old commit SHAs. All pending fields replaced with real evidence.
- `docs/verification/render.md`: Filled deploy SHA `07e7976...`, branch `main`, status `live`. Removed pending section.
- `docs/verification/final-checklist.md`: Updated PR count (6), CI URLs, Release asset, Render SHA. Full candidate SHA written. Only REFLECTION.md remains PENDING.
- `README.md`: Added evaluator/submission links table. Fixed `provider check` description (mock readiness, not network reachability). Fixed config table (`llm.baseUrl/model/credentialRef/timeoutMs` as flat fields, not nested `llm.openaiCompatible`). Fixed `credentialRef` description (exact key, not `<REF>_API_KEY`). Updated distribution to prioritize GitHub Release 1.0.
- `PLAN.md`, `SPEC_PROCESS.md`, `AGENT_LOG.md`: Added final evidence closeout entries. Removed all pending placeholder strings.
- `SPEC.md`: Fixed config schema listing (flat `llm.baseUrl`/`llm.model`/`llm.credentialRef`/`llm.timeoutMs`, not nested `llm.openaiCompatible`).

### Verification

- `npm test`: 24 files, 238 tests PASS.
- `npm run ci:offline`: PASS.
- `npm run demo:deterministic`: PASS.
- `npm run build`, `npm run build:binary`: PASS.
- `git diff --check`: PASS.

### Remaining Pending

- Student-authored `REFLECTION.md` body (1500–2500 Chinese characters).
- After reflection commit: confirm latest GitHub Actions and NJU GitLab `unit-test` both PASS.
- Course submission platform upload.

### Lessons Learned

- `fileURLToPath()` is essential for cross-platform path resolution in tests; `new URL().pathname` produces double-drive-letter paths on Windows.
- Programmatic CLI API (`createCli()`) is more robust than `execSync` for tests that need to exercise the full harness.
- Evidence documents should be structured around a single runtime-verified candidate commit, not accumulating historical runs.
- Human-confirmed evidence (GitLab UI, Render Dashboard) needs explicit provenance notes distinguishing it from agent-verified evidence (API calls, git refs).
