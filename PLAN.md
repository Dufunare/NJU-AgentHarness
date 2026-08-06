# Coding Agent Harness V0 实施计划

> **供 agentic worker 使用：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans`，按任务逐项实施本计划。步骤使用 checkbox（`- [ ]`）跟踪。

**目标：** 构建满足课程交付要求的 AI4SE Coding Agent Harness V0：一个最小、确定性的 Coding Harness，其核心贡献是反馈再注入、重试与无进展终止。

**架构：** 实现一个与 UI 无关的 `HarnessCore`，由 CLI、WebUI、demo 和测试共同复用。模块保持小而清晰：config、data model、action parser、LLM Provider、tools、governance、approval state、memory、trace、feedback、core loop、CLI、Web API/UI、packaging 与 CI。`ScriptedMockLLM` 是确定性基线；OpenAI-compatible Provider 为实验性能力，只通过 mock HTTP transport 测试。

**技术栈：** Node.js 22 LTS、TypeScript strict mode、ESM（`NodeNext` module/moduleResolution，服务端相对 import 使用 `.js` 后缀）、Vitest、Zod、Commander、Fastify、Vite + React + TypeScript（`react-jsx`、`@types/react`、`@types/react-dom`）、Open Design 操作工具指导、`@yao-pkg/pkg` 单文件 Windows x64 可执行程序、Linux x64 Docker、Render Docker Web Service mock-only 部署、GitHub Actions 与 NJU GitLab CI。

## 全局约束

- 不实现 MCP、Skill 系统、多 agent 编排、并行调度、读写锁、向量记忆、embedding 检索、复杂 RAG、跨项目 registry、完整 Agent OS 或生产级真实 Provider 管理。
- 所有核心测试、机制 demo 与 CI 检查必须在无网络、无真实 LLM 凭据时通过。
- `ScriptedMockLLM` 是确定性运行基线；其输入断言必须证明修正动作返回前，反馈已经重新注入。
- 真实 Provider 协议转换只通过 mock HTTP transport 测试。
- `GovernanceDecision.kind` 精确限定为 `allow | deny | requires_approval`。
- Governance 只负责策略判断和审批状态转换，不执行工具，也不依赖 LLM。
- 命令超时表示为 `ToolResult.status = "timeout"` 和 `FeedbackResult.classification = "timeout"`。
- 测试通过只是反馈；必须由后续显式 `done` 动作完成运行。
- `invalid_action` 是反馈，不直接停止运行；重复非法动作由 retry/no-progress 策略终止。
- `run_tests` 是显式 agent 工具动作，只执行 `config.testCommand`，agent 不能通过参数覆盖该命令。
- `outputLimits.stdoutChars`、`outputLimits.stderrChars`、`outputLimits.fileContentChars` 限制工具结果、轨迹和反馈摘要。
- Memory、trace 与 pending approval 默认位于受保护的 `.harness/`；agent 请求的 `write_file` 不能修改 `.harness/`。
- 凭据通过 `CredentialStore` 存储；配置只保存 `credentialRef`，绝不保存原始 key。
- public-demo 模式不注册真实 Provider、不读取凭据，只暴露预定义场景，不接受用户命令或项目路径，使用一次性工作区，并通过显式 allowlist 限制命令执行。
- 主要分发是经过测试的单文件 Windows x64 可执行程序。Docker 是从源码构建的附加 Linux 运行与 Render 部署路径。
- 审批 approve/reject API 同时要求 `runId` 和公开 `approvalId`；CLI/Web 层必须传递 `RunResult.approvalId` 中的 generation token，不得读取私有 approval-store 文件。
- 每次独立 `HarnessCore.run()` 使用全新的 retry/no-progress state；审批恢复使用持久化的 pending run state。
- 每个正式任务必须使用 TDD：失败测试、观察 RED、最小实现、通过验证、审查、提交。

---

## 实现前门禁：冷启动验证

该门禁在 SPEC/PLAN 一致性审查后、Task 1 前执行，不属于实现任务。

- [ ] 只向一个全新、不同类型、非主 agent 提供 `SPEC.md`、`PLAN.md` 和仓库树。
- [ ] 在新会话启动，不导入先前对话历史、记忆或口头解释。
- [ ] 要求其尝试 1–2 个依赖已满足的早期任务，推荐 Task 1 与 Task 2。
- [ ] 告知其遇到不确定立即暂停，不得猜测。
- [ ] 将所有歧义、错误开端或缺失接口记录到 `SPEC_PROCESS.md`。
- [ ] 记录其代码产物，以及冷启动 worktree 被保留还是丢弃。
- [ ] 若冷启动发现真实歧义，修订 `SPEC.md` 或 `PLAN.md`。
- [ ] 正式 Task 1 前取得人工确认。

`SPEC_PROCESS.md` 中的预期证据：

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

## 正式实施协议

每个正式任务均需：

- [ ] 在开始执行时使用 feature branch，或使用以下实施 worktree：`feature/core-loop`、`feature/governance`、`feature/feedback`、`feature/integration`、`feature/delivery`。
- [ ] 使用 subagent-driven development 时，每个任务使用新的 subagent。
- [ ] 先编写失败测试并运行窄范围失败命令。
- [ ] 实现使测试通过所需的最小真实行为。
- [ ] 运行窄范围测试，再运行相关回归命令。
- [ ] 提交前审查 SPEC 符合性和代码质量。
- [ ] 进入下一任务前修复 critical review finding。
- [ ] 在 `PLAN.md` 勾选任务并附上 commit hash。
- [ ] 在 `AGENT_LOG.md` 记录人工修改。
- [ ] 每个 worktree 保持一个 PR；PR 描述列出使用的 subagent 与人工修改。

不要为每个 Task 创建一个 worktree。使用以上五个 worktree 聚合相关状态，同时保持每个任务由新的 agent 执行。

## 依赖与 Worktree 映射

```text
Tasks 1-4:   feature/core-loop
Task 5:      feature/governance
Tasks 6-7:   feature/feedback
Tasks 8-9:   feature/integration
Tasks 10-17: feature/delivery
```

任务依赖：

- Task 1 阻塞所有实现任务。
- Task 2 依赖 Task 1。
- Task 3 依赖 Tasks 1–2。
- Task 4 依赖 Tasks 1–3。
- Task 5 依赖 Tasks 1–4。
- Tasks 6 和 7 依赖 Tasks 1–4，可与 Task 5 并行。
- Task 8 前先合并 governance 与 feedback PR。
- `feature/governance` 与 `feature/feedback` 合并后，从最新 `main` 创建 `feature/integration`，执行 Tasks 8–9。
- Task 8 依赖 Tasks 5–7。
- Task 9 依赖 Task 8。
- Tasks 10–11 依赖 Task 3；若接口稳定，可在 Task 8 前执行。
- Tasks 12–13 依赖 Task 8。
- Tasks 14–17 依赖 Tasks 9–13。

## 文件结构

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

## 核心接口

以下名称是跨任务最终契约，不得漂移。该代码块不是要求 Task 1 将所有 runtime symbol 都放入 `src/types.ts`；Task 1 只负责共享类型与接口声明，每个 runtime symbol 只在其归属任务与模块中实现。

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

export type LlmInput = { context: ContextMessage[]; toolMenu: ToolName[] };
export type LlmOutput = { message: string; action: unknown; raw: unknown };

export interface LLMProvider {
  next(input: LlmInput): Promise<LlmOutput>;
  snapshotState?(): unknown;
  restoreState?(state: unknown): void;
}

export type Action =
  | { type: "done"; summary: string }
  | ({ type: "call_tool" } & ToolArgs)
  | { type: "invalid"; reason: string; raw: unknown };

export type AgentDecision = { round: number; message: string; action: Action; raw: unknown };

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

export type ApprovalRequest = ApprovalRequestInput & { approvalId: string };
export type RunState = { runId: string; round: number; elapsedMs: number; traceId: string };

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

export type RetryState = { lastFingerprint?: string; repeatCount: number };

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

## Task 1：工程脚手架、Lockfile 与共享数据模型

**文件：** 创建 `package.json`、`package-lock.json`、`tsconfig.json`、`vitest.config.ts`、`src/types.ts`、`tests/types/types.test.ts`。

**接口产物：** strict TypeScript 项目、`npm ci`、`npm run typecheck`、`npm test`、`npm run ci:offline`，以及上述共享类型。

- [x] 使用 production import、`satisfies` 和 `@ts-expect-error` 编写 `tests/types/types.test.ts`；不得通过手写允许值数组复制 union 类型来测试。
- [x] 覆盖非法 stop reason、非法 governance kind 与合法 `RunResult` 类型契约。
- [x] 运行 `npm test -- tests/types/types.test.ts`；脚手架不存在时预期失败。
- [x] 运行一次 `npm install` 生成 `package-lock.json`。runtime dependencies：`zod`、`commander`、`fastify`、`@fastify/static`、`dotenv`、`keytar`；dev dependencies：`typescript`、`vitest`、`vite`、`@vitejs/plugin-react`、`react`、`react-dom`、`@types/node`、`@types/react`、`@types/react-dom`、`@testing-library/react`、`@testing-library/jest-dom`、`jsdom`、`@yao-pkg/pkg`。
- [x] 在 `package.json` 中精确定义 `build:server`、`build:web`、`build`、`start:web`、`build:binary`、`typecheck`、`test`、`ci:offline`。
- [x] `tsconfig.json` 使用 `module: "NodeNext"`、`moduleResolution: "NodeNext"`、`jsx: "react-jsx"`、strict mode，并包含 src/tests/Vitest config；会输出到 Node ESM 的相对 import 使用 `.js` 后缀。
- [x] 配置 Vitest，使 WebUI 测试运行于 `jsdom`，core/server 测试运行于 Node。
- [x] `src/types.ts` 只实现共享类型和接口，不提供 `parseAgentResponse` 或 `HarnessCore` 的可执行 stub。
- [x] 脚手架 GREEN 后，临时引入至少一个真实类型错误，证明 `npm run typecheck` RED，再恢复并重新 GREEN。
- [x] 运行 `npm ci`、`npm run typecheck`、`npm test -- tests/types/types.test.ts`；预期 PASS。
- [x] 提交：`chore: scaffold harness project`。

Task 1 完成提交：`7fb9eb996021e0d3ad416daf12f67f574a95bcdc`。

## Task 2：Config Loader、默认值与输出限制

**文件：** 创建 `src/config/schema.ts`、`src/config/loadConfig.ts`、`harness.config.example.json`、`tests/config/config.test.ts`。

**接口：** `loadConfig(configPath: string): Promise<HarnessConfig>` 相对于配置文件目录标准化路径，并拒绝原始 secret。

- [x] 测试合法配置、`testCommand`/`outputLimits`、相对路径标准化、缺失 `testCommand`、非法输出限制、原始 `apiKey`、越出工作区的 memory/trace path。
- [x] 证明 `HarnessConfigInput` 可省略 `memory`/`trace`，默认到 `<canonicalWorkspace>/.harness/memory.json` 与 `<canonicalWorkspace>/.harness/traces`。
- [x] 证明显式相对 `memory.path`、`trace.path` 相对于配置文件目录解析，且必须仍位于工作区内。
- [x] 所有配置对象使用 strict schema，未知字段被拒绝。
- [x] Zod 解析前递归拒绝敏感 key；key 转小写并移除 `_`、`-`、`.` 后，精确匹配 `apikey`、`token`、`secret`、`password`；`tokenLimit` 等仅包含子串的 key 不拒绝。
- [x] 测试路径统一使用 `os.tmpdir()` 与 `path.join()`，并在 `afterEach` 或 `finally` 清理。
- [x] 运行 `npm test -- tests/config/config.test.ts`；预期 RED。
- [x] 实现 Zod schema、路径默认值、绝对路径标准化与 containment 检查。
- [x] Task 2 对不存在的 config-owned path 使用 lexical normalization；工具路径 symlink escape 与 nearest-existing-parent canonicalization 留给 Task 5。
- [x] 更新 `harness.config.example.json`。
- [x] 运行 `npm test -- tests/config/config.test.ts` 与 `npm run typecheck`；预期 PASS。
- [x] 提交：`feat: add validated harness config`。

Task 2 完成提交：`def876b37cee1392ae256390f8588606594aa7cc`。

## Task 3：动作解析与 ScriptedMockLLM

**文件：** 创建 `src/llm/provider.ts`、`src/llm/actionParser.ts`、`src/llm/scriptedMock.ts`、`tests/llm/actionParser.test.ts`、`tests/llm/scriptedMock.test.ts`。

**接口：** `LLMProvider.next(input): Promise<LlmOutput>`；`parseAgentResponse(...)`；`ScriptedMockLLM.next(...)`。

- [x] 测试 `done`、合法 tool call、未知/禁用工具、非法 JSON、缺失字段、非法参数，以及带额外 `command` 的 `run_tests`。非法响应返回嵌套 `AgentDecision.action.type = "invalid"`，而不是抛异常。
- [x] mock 第二步只有在上下文包含 `feedbackClassification: "test_failure"` 与 `TEST_FAILURE` 时才返回。
- [x] 证明 `ScriptedMockLLM.next()` 返回原始 `LlmOutput`，随后由 `parseAgentResponse()` 解析。
- [x] 运行 `npm test -- tests/llm`；预期 RED。
- [x] 实现 Zod action schema、严格工具参数 schema、脱敏友好的 raw capture 与 mock 输入断言。
- [x] 运行 `npm test -- tests/llm` 与 `npm run typecheck`；预期 PASS。
- [x] 提交：`feat: add deterministic llm contracts`。

Task 3 完成提交：`2b7ea07027eb32eda41b09d9ab9e4e0e9ae52190`。

## Task 4：Tool Registry、文件工具、命令工具与 run_tests

**文件：** 创建 `src/tools/toolTypes.ts`、`src/tools/toolRegistry.ts`、`src/tools/fileTools.ts`、`src/tools/commandTools.ts`、`tests/tools/tools.test.ts`。

- [x] parser 层证明禁用/未知工具和带额外参数的 `run_tests` 成为 `Action.type = "invalid"`。
- [x] registry 只接收已校验的 `call_tool`。
- [x] 测试文件内容截断、stdout/stderr `[TRUNCATED]`、命令 timeout 和 `run_tests` 只执行 `config.testCommand`。
- [x] 实现真实 `Map<ToolName, ToolHandler>` registry，以及四个独立 handler。
- [x] 运行 `npm test -- tests/tools/tools.test.ts`；预期 PASS。
- [x] 提交：`feat: add tool registry and core tools`。

Task 4 完成提交：`bee1a72c87986e071a31fb15ddd44161426b69c1`。

Task 4 外部审查修复：`4658247a6dafae9a794f545e1ddd89d01131cfe3`，覆盖总长度截断、共享 action schema 的严格 registry 校验、POSIX 进程树 timeout，以及 Task 2 symlink workspace/runtime path 行为。

## Task 5：工作区边界、危险命令与审批状态

**文件：** 创建 governance、approval 与 run snapshot 模块及其测试。

- [x] 测试受保护路径、symlink 逃逸、命令 allow/deny/requires_approval、approve resume 与 reject。
- [x] 对存在路径使用 realpath；新写入路径对最近存在父目录 realpath，并拼接完整未解析后缀；最终 canonical path 必须位于 canonical workspace 内。
- [x] 拒绝 agent 写入 `.harness/`。
- [x] 分类工作区外递归删除、提权、凭据输出、网络发布/部署和审批策略匹配命令。
- [x] pending approval 存于 `.harness/approvals/`，快照存于 `.harness/runs/<run-id>.json`。
- [x] 运行窄范围测试；预期 PASS。
- [x] 提交：`feat: add governance and approval state`。

Task 5 完成提交：`98ed65dc52827fa75fc0e26d00d459e22990dfc7`。

Task 5 审查修复：`563cc1c316f6a2cfcd109686376fb4590f5b6a55`；外部分支审查修复：`1a999e67dbc0f859f53472b4c6af3d75c69215d5`。覆盖相对/多目标/引号递归删除、Windows x64 形式、token-sequence 审批匹配、Provider 前缀凭据输出拒绝和 CMD 选项处理。

## Task 6：Memory、Trace 与脱敏

**文件：** 创建 `memoryStore`、`redact`、`traceStore` 与测试。

- [x] 测试缺失 memory 初始化、非法 JSON 在主循环前失败、固定上下文顺序、checkpoint、增量 trace、fatal trace，以及 `AgentDecision.raw`、secret 字段和已配置 secret 值脱敏。
- [x] JSON memory 按 `project_notes`、`checkpoints` 顺序注入上下文。
- [x] 每次状态变化都 append trace，而不是只在运行结束时写入。
- [x] 运行测试并提交 `feat: add memory and trace stores`。

Task 6 完成提交：`eb8bf033db9ffb993c137818e196c14c74e193f0`；审查修复：`c2f0615569371b260b6907430e658dc07c0af300`，覆盖串行 trace append 与安全 run id。

## Task 7：确定性反馈、Sensor Report、重试与无进展

**文件：** 创建 feedback sensor/classifier/fingerprint/retry policy 与测试。

- [x] 测试 pass、test failure、command error、timeout、guardrail blocked、approval required/rejected、invalid action、稳定失败摘要、稳定截断和达到阈值后的 no-progress。
- [x] fingerprint 排除 timestamp、run id、duration、trace id 与绝对临时路径。
- [x] 实现 `ProcessResultSensor`、固定 severity mapping、稳定 token（`TEST_FAILURE`、`TIMEOUT`、`NO_PROGRESS`）和 normalized fingerprint。
- [x] no-progress 由 core 写入最终 `FeedbackResult` 和 trace。
- [x] 运行测试并提交 `feat: add deterministic feedback loop`。

Task 7 完成提交：`d7dfed052032dc183b06205f413f96d567c8bedd`；审查修复：`e1b286c934915e601c2b87fa75222d90ff54e913`；feedback 分支最终修复：`c68d4ec4e4c14b1ecb406c4b74add720fa42f55f`。

## Task 8：HarnessCore 完整循环

**文件：** 创建 `src/core/context.ts`、`src/core/harnessCore.ts`、`tests/core/harnessCore.test.ts`。

- [x] 集成测试覆盖 config → memory → context → LLM → parse → run guard → governance → tool → feedback → trace → reinjection → next/stop。
- [x] 证明 pass 不直接完成、invalid action 会再注入、危险动作不进入 tools、审批恢复同一运行、拒绝记录反馈、fatal error 仍写 trace。
- [x] 增加跨进程审批恢复测试：丢弃第一个 `HarnessCore`，由新实例加载快照，使用公开 `approvalId` 恢复同一 run/round/trace/provider cursor/retry state。
- [x] 在 core 而不是 governance 中实现 max rounds 与 wall-clock guard。
- [x] pending 时保存 approval state 与包含身份、retry、elapsed、Provider state 的 `PendingRunSnapshot`。
- [x] approve/reject 要求 `(runId, approvalId)`，依次执行 claim、审批记录校验、快照加载与 generation 校验、运行时身份校验、Provider/retry 恢复、consume 和继续/拒绝。
- [x] consume 前请求级错误保留快照与 pending 状态；duplicate/stale 请求不污染权威 trace。
- [x] terminal 后重复审批返回 `approval_not_pending`；pending 但快照缺失返回 `approval_snapshot_unavailable`。
- [x] approve 至多执行一次待审批动作，保持 elapsed/retry，并在 dispatch 前删除已消费快照。
- [x] 返回完整 `RunResult`。
- [x] 提交：`feat: add harness core loop`。

Task 8 完成提交：`728ea216b64d5ba317caa7ce338862991bfc3b83`；审查修复：`5ea4415d55c0769b8088fc3bb87ed17bfbdd0656`。

## Task 9：Mock 机制 Demo 与 E2E 验收

**文件：** 创建 `src/demos/scenarios.ts`、`tests/acceptance/mechanisms.test.ts`、`examples/mock-scripts/*.json`。

- [x] 验收测试检查真实行为而不是 demo 名称：guardrail 不产生 tool result；反馈修正中失败反馈先于修正写入；no-progress 以 `no_progress` 停止；approval-flow 使用 managed session 恢复或拒绝同一 pending run。
- [x] 使用 `ScriptedMockLLM` 和一次性工作区实现预定义场景，全部离线。
- [x] 提交：`test: add deterministic mechanism demos`。

Task 9 完成提交：`e53ca8e4dd894d41c2baac50a2ff95defef5de81`；审查修复：`6db286c0645a8981f61af542251867be5a4c5b40`。

集成最终修复：`8ac71bcf01dbafd0c0104d412f74c3b626081412`、`73a1f16213a223b3a4b1507082d9a198e08effe0`、`e9e752dd6adeef782c0af3d0c4df8dc2542e9e6e`、`43257b595607db3425ae5da641511712d86dbd7b`、`a3312aeaa432ad2150dfe0c00b1d969f4ab66488`。这些提交覆盖 Provider state 持久化、独占 claim、审批 generation 绑定、每次 run 的 retry 隔离、canonical runtime identity、请求级审批错误、terminal 后重复审批、缺失快照、硬崩溃与 at-most-once 权衡。V0 不实现 claim lease、TTL、PID 检查或自动 stale-claim 恢复。

## Task 10：实验性 OpenAI-Compatible Provider

**文件：** 创建 `src/llm/openaiCompatible.ts`、`tests/provider/openaiCompatible.test.ts`。

- [x] 测试成功、HTTP 非 2xx、transport error、固定 timeout、空响应、非法 action JSON。
- [x] Provider 返回 `LlmOutput`，由后续 parser 生成 `AgentDecision`。
- [x] 实现单轮非流式转换、固定 timeout 与基础错误标准化，不泄漏 credential。
- [x] 提交：`feat: add experimental openai provider`。

Task 10 完成提交：`dc6e53e67a9eee323bab4b02e73d87b2317192e3`；审查修复：`ad09b8bc21b4a233054344e50be218cee502b98e`。

## Task 11：CredentialStore 与首次运行凭据流程

**文件：** 创建 credential store/keychain/env 模块、`.env.example`、测试，并修改 `.gitignore`。

- [x] 测试 keychain contract、native adapter lazy-load、环境变量回退、带明文警告的 `.env` 回退、交互式隐藏输入和非交互缺失凭据。
- [x] 实现解析顺序：OS keychain → environment/`.env` → missing。
- [x] `.env` 加入 `.gitignore`；`.env.example` 只列变量名。
- [x] 提交：`feat: add credential store`。

Task 11 完成提交：`4be2d88cf497987db5ef5994128285a8a2d4f8e5`；审查修复：`d94d82dc8636ec4ca419d92e5e3677673db650a1`。

## Task 12：可用 CLI

**文件：** 创建 `src/cli/index.ts`、`tests/cli/cli.test.ts`，修改 `package.json`。

- [x] 测试所有命令调用正确的 core/provider/credential 接口，并返回稳定退出码 `0`、`1`、`2`、`3`、`4`。
- [x] approve/reject 传递公开 `approvalId`，不读取私有存储。
- [x] demo 测试断言真实 `RunResult` 与 trace 摘要。
- [x] 使用 Commander 连接真实模块；credential set 使用隐藏输入；trace 按 run id 读取；提供 `--version`。
- [x] 提交：`feat: add functional cli`。

Task 12 完成提交：`b3f8f9b083b6c4767199f2a317ef46ab292c0a6b`；审查修复：`ff6bcef63e6c06838a31aba48b6bba608d45b809`、`340b1aff2766e6f3d03b9e46c1a6e149b8f52b5d`。

## Task 13：Fastify Web API

**文件：** 创建 `src/web/server.ts`、`src/web/start.ts`、`tests/web/server.test.ts`、`tests/web/publicMode.test.ts`。

**接口：** `createServer(options): FastifyInstance`；端点包括 `GET /api/scenarios`、`POST /api/run-demo`、`GET /api/run/:id`、approve/reject 与 `GET /healthz`。

- [x] 测试健康检查不初始化 credential/provider；只列预定义场景；run-demo 返回 `{ runResult, traceEntries }`；run lookup；approve/reject；public mode 拒绝任意场景、命令、路径、脚本、上传和真实 Provider 配置。
- [x] `createServer()` 使用依赖注入；`start.ts` 监听 `process.env.PORT ?? 3000`；存在时提供 `dist/web` 静态资源。
- [x] 提交：`feat: add web api`。

Task 13 完成提交：`1d4854fab5cccd012814a9ea3917be5f93748178`、`1c962b5`；审查修复：`5634b606f837e5990dd42773ef3dbf42d1fc2641`。

## Task 14：React WebUI

**文件：** 创建 Vite config、`src/web/app/` 与 `tests/web/webui.test.ts`。

- [x] 测试场景选择、Run、状态、trace、反馈分类、停止原因和 pending approve/reject。
- [x] 使用 React plugin，`root: "src/web/app"`，输出到 `../../../dist/web`。
- [x] 界面仅包含一个操作屏：scenario、Run、状态、逐轮 decision/action、governance、tool、feedback、stop reason、approve/reject。
- [x] 样式保持克制、可检查，不增加 router、账户、编辑器、项目管理或独立业务逻辑。
- [x] 提交：`feat: add webui screen`。

Task 14 完成提交：`3cca93e32bca75d39ced4edb8fd4a7f3101a0936`；审查修复：`fdace666c7f9522288a44a6a17e244f0e03fa214`。

## Task 15：Windows 单文件二进制

**文件：** 创建 `scripts/build-binary.mjs`、`tests/packaging/binary.test.ts`，修改 `package.json`。

- [x] 测试 `@yao-pkg/pkg`、`node22-win-x64`、输出 `artifacts/nju-agent-harness-win-x64.exe`、keytar `.node` native asset，以及 Windows CI smoke 命令。
- [x] 实现打包脚本和 native addon asset 配置；mock-only 命令不得提前加载 keytar。
- [x] 若 keytar 无法在单文件产物中工作，记录失败并替换为 Windows Credential Manager adapter。
- [x] 提交：`chore: add windows binary packaging`。

Task 15 完成提交：`066c1890e69c80dbac938f443a1729b1e2af1cc1`；审查修复：`e2a5347a64a45e1afd2dbc21449fd66d31e3c8bb`。

## Task 16：Docker 与 Render 公网 Demo 路径

**文件：** 创建 `Dockerfile`、`render.yaml`、`tests/packaging/docker.test.ts`，修改 README。

- [x] 测试 Dockerfile 包含 `npm ci`、`npm run build`、`MOCK_ONLY=true`、`EXPOSE 3000` 和 Web service command，而非一次性 CLI demo。
- [x] 测试 Render 为 Docker Web Service 且 `MOCK_ONLY=true`。
- [x] smoke script 构建/运行容器，检查 `$PORT`、`/healthz` 200 与预定义 demo API。
- [x] 使用 Node 22 Linux x64 image 实现 Dockerfile 和单实例 mock-only Render 服务。
- [x] 提交：`chore: add docker render path`。

Task 16 完成提交：`9e4a5be73de15c42329730bfede6dcca98810905`；审查修复：`bb73fc4fed7a70be96c5c693e67b536b264d2ec9`。修复包括严格 `.dockerignore` 与有界 readiness/精确 HTTP 200 smoke。

## Task 17：双 CI、README、证据与最终交付门禁

**文件：** 创建 `.github/workflows/ci.yml`、`.gitlab-ci.yml`、`docs/verification/ci.md`、`REFLECTION.md`、CI/docs 测试；修改 README、日志、流程记录和 package scripts。

- [x] GitHub Actions 测试要求 `npm ci`、`npm run ci:offline`、确定性 demo、Windows binary smoke、artifact upload 与 Docker build。
- [x] GitLab 测试要求名为 `unit-test` 的 job，并调用相同 `npm run ci:offline`。
- [x] README 测试覆盖项目概述、安装、运行、WebUI、分发、目录、安全、部署 URL、依赖/许可证、未签名警告与 CI 证据链接。
- [x] 交付文档测试要求真实 CI URL、commit hash、状态、artifact 名称、Docker 与 Render 证据。
- [x] 创建 `REFLECTION.md` 骨架，明确 1500–2500 中文字正文必须由学生本人撰写。
- [x] 添加 Final Delivery Gate：推送两个远端、等待流水线、记录真实 URL/SHA、下载并 smoke Windows artifact、部署 Render、验证 `/healthz` 和预定义 demo、更新 README/证据、确认反思正文。
- [x] 提交：`docs: add ci evidence and final delivery gate`。

Task 17 初始提交：`fae9940939c24ce5c2c04837bd4c180d9fd7fce8`；审查修复：`0e7e35d095bff29e90d7a7dfbdb2e3805d99a1b8`。

最终分支审查修复：

- `f7dea6ef2c60d95291490352da15a15b5c299248`：真实 Provider secret 共享给 `JsonTraceStore` 脱敏。
- `52c2433952ce995dbb7ad76684c5031087e1bf8d`：扩展到 memory checkpoint 和 pending snapshot。
- `df6e60099e9fa16385b3065015141137a090eb3c`：CLI JSON `RunResult` 同样脱敏。
- `dbf55e71d9d0d834694c85c64e2247ea700ab34f`：approval record 脱敏，同时保留非 secret `credentialRef`。
- `f66325439eeb6e72a574c6b23c6713a07ad28831`：`AbortSignal` timeout、非 JSON HTTP error 与含 secret 待审批可执行状态 fail-closed。
- `5ed0d2e416d741882fb5f6fbae232b251d7b1496`：先保存/验证快照再写审批记录，并在审批持久化失败时回滚。
- `d14c213ada457c16c3822b0b244f0a9264df87f6`：Vitest `maxWorkers: 1`，消除完整套件中的资源饥饿不稳定。

## 2026-08-05 — Task 17 后续：移除 GitLab DinD 并同步契约

**背景：** 原计划要求 GitLab CI 使用 `docker:27-dind` 构建 Docker，修复提交 `0e7e35d` 增加了 `DOCKER_HOST` 与 `DOCKER_TLS_CERTDIR`。

**运行时发现：** NJU GitLab 共享 runner 执行 DinD 时因 mount permission denied 失败，Docker daemon 未监听 2375/2376。该问题不是 Dockerfile 构建失败；同一 Dockerfile 在 GitHub Actions 构建成功。根因是共享 runner 不具备 DinD 所需 `privileged` 权限。

**人工决策（2026-08-05）：** 从 `.gitlab-ci.yml` 移除 DinD job。GitLab 只保留课程要求的 `unit-test`，执行 `npm ci`、`npm run ci:offline`、`npm run demo:deterministic`。Docker build、Windows binary build/smoke 和 artifact upload 由 GitHub Actions 负责。

**RED/GREEN 契约验证：** `tests/ci/ci.test.ts` 断言 GitLab 配置不包含 `docker:27-dind` 或 `DOCKER_HOST`；该测试在简化提交 `ae2a74f` 后通过，真实意图已更新为 GitLab 离线测试与 demo、GitHub Actions Docker build。

**同步范围：** `.gitlab-ci.yml`、`SPEC.md` §15、README CI 说明、CI 测试、PLAN、SPEC_PROCESS、AGENT_LOG。

## 自审清单

- SPEC 中每个 V0 要求均映射到任务。
- 冷启动验证在 Task 1 和正式实现前完成。
- Tasks 7–8 以确定性测试证明反馈分类、再注入、重试和无进展。
- CLI、demo、WebUI、Docker 与 CI 测试检查真实行为和共享 core 输出，而非空壳字符串。
- `RunResult`、`RunStopReason`、`GovernanceDecision`、`ToolResult`、`FeedbackResult` 与 SPEC 一致。
- 非目标没有被实现成 V0 验收要求。
- Windows x64 单文件 executable 是主要分发；Docker 是 Linux 运行与 Render 部署路径。
- README、`REFLECTION.md`、`docs/verification/ci.md` 覆盖最终课程清单。

## 2026-08-05 — Task 17 Render 证据与评审指南

**人工操作：** 从 `main` 使用 `render.yaml`/`Dockerfile` 创建 `nju-agent-harness-demo`，设置 `MOCK_ONLY=true`、单免费实例、`/healthz`，公网 URL 为 `https://nju-agentharness-demo.onrender.com/`。

**agent 验证：** 14 项 API 测试全部通过，包括 `/`、`/healthz`、`/api/scenarios`、四个场景、approve/reject 与六项非法输入拒绝；完整证据见 `docs/verification/render.md`。

**示例配置缺陷修复：** `harness.config.example.json` 原先引用不存在的 `examples/mock-script.json`。创建 `examples/mock-scripts/basic-run.json`，增加存在性与完整 `harness run` TDD；RED 后创建脚本并更新配置，随后 GREEN。

**README 评审指南：** 增加 Evaluator Quick Start、5 分钟验收路径、完整 CLI 与退出码、demo 表、配置字段与 Provider 示例、WebUI API/安全/免费实例说明、Actions artifact 下载、按 Runtime/Web Build/Test/Packaging 分类的真实许可证。

**文档同步：** 更新 SPEC、README、CI/Render/checklist、文档测试、SPEC_PROCESS 和 AGENT_LOG。

## 2026-08-05 — 最终证据收口

**PR #6：** 以 merge commit `07e7976942f54db3e0206bde6c1608474b9e92d9` 合并。

**证据核对：**

- GitHub Actions run #30994601454：PASS，3 个 job 全部通过。
- NJU GitLab pipeline #317991：PASS，`unit-test` PASS。
- GitHub Release 1.0：已验证；资产 `nju-agent-harness-win-x64.exe`，76,950,832 bytes，SHA-256 `B23EA583...`。
- Render deploy SHA：`07e7976...`，由 Dashboard 人工确认；状态 live。
- `origin/main` = `nju/main` = `07e7976...`，commit match 已确认。

**清理：** 移除交付文档中的旧占位符；更新 CI/Render/checklist；修正 README Provider check、扁平 `llm` 配置、`credentialRef` 精确 key 说明；增加评审/提交链接表和 `tests/docs/finalEvidence.test.ts`。

**验证：** 完整测试、typecheck、deterministic demo、build 与 binary build 均通过。