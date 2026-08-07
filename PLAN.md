# Coding Agent Harness V0 实施计划

> **供 agentic worker 使用：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans`，按任务逐项实施本计划。步骤使用 checkbox（`- [ ]`）语法跟踪。

**目标：** 构建满足课程交付要求的 AI4SE Coding Agent Harness V0：一个最小、确定性的 Coding Harness，其核心贡献是反馈再注入、重试与无进展终止。

**架构：** 实现一个与 UI 无关的 `HarnessCore`，由 CLI、WebUI、demo 和测试共同复用。模块保持小而清晰：config、data model、action parsing、LLM Provider、tools、governance、approval state、memory、trace、feedback、core loop、CLI、Web API/UI、packaging 与 CI。`ScriptedMockLLM` 是确定性基线；OpenAI-compatible Provider 为实验性能力，只通过 mock HTTP transport 测试。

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
- Memory、trace 与 pending approval 默认位于受保护的 `.harness/` 路径；agent 请求的 `write_file` 不能修改 `.harness/`。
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

## Task 1：工程脚手架、Lockfile 与共享数据模型

**文件：** 创建 `package.json`、`package-lock.json`、`tsconfig.json`、`vitest.config.ts`、`src/types.ts`、`tests/types/types.test.ts`。

**接口产物：** strict TypeScript 项目、`npm ci`、`npm run typecheck`、`npm test`、`npm run ci:offline`，以及上面列出的共享类型。

- [x] 使用 production import、`satisfies` 和 `@ts-expect-error` 编写 `tests/types/types.test.ts`；不得通过手写允许值数组复制 union 类型来测试。
- [x] 包含以下类型契约检查：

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

- [x] 运行 `npm test -- tests/types/types.test.ts`；脚手架不存在时预期失败。
- [x] 运行一次 `npm install` 生成 `package-lock.json`。Dependencies：`zod`、`commander`、`fastify`、`@fastify/static`、`dotenv`、`keytar`。Dev dependencies：`typescript`、`vitest`、`vite`、`@vitejs/plugin-react`、`react`、`react-dom`、`@types/node`、`@types/react`、`@types/react-dom`、`@testing-library/react`、`@testing-library/jest-dom`、`jsdom`、`@yao-pkg/pkg`。
- [x] 在 `package.json` 中精确定义 `build:server`、`build:web`、`build`、`start:web`、`build:binary`、`typecheck`、`test` 和 `ci:offline`。
- [x] 在 `package.json` 中使用以下 script 契约：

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

- [x] 配置 `tsconfig.json`：`module: "NodeNext"`、`moduleResolution: "NodeNext"`、`jsx: "react-jsx"`、strict mode，并包含 `src/**/*.ts`、`src/**/*.tsx`、`tests/**/*.ts`、`tests/**/*.tsx`、`vitest.config.ts`。会输出到 Node ESM 的相对 TypeScript import 使用 `.js` 后缀。
- [x] 配置 Vitest project 或按文件指定环境，使 WebUI 测试运行于 `jsdom`，core/server 测试运行于 Node。
- [x] `src/types.ts` 只实现共享类型与接口。
- [x] 不为 `parseAgentResponse` 或 `HarnessCore` 提供可执行实现或抛错 stub；其 runtime 定义分别属于 Task 3 和 Task 8。
- [x] 脚手架 GREEN 后，临时应用至少一个真实的非法类型改动，证明 `npm run typecheck` 因 `@ts-expect-error` 或 `satisfies` 而 RED；随后恢复正确类型并重新 GREEN。
- [x] 运行 `npm ci`、`npm run typecheck`、`npm test -- tests/types/types.test.ts`；预期 PASS。
- [x] 提交：`chore: scaffold harness project`。

Task 1 完成提交：`7fb9eb996021e0d3ad416daf12f67f574a95bcdc`。

## Task 2：Config Loader、默认值与输出限制

**文件：** 创建 `src/config/schema.ts`、`src/config/loadConfig.ts`、`harness.config.example.json`、`tests/config/config.test.ts`。

**接口：** `loadConfig(configPath: string): Promise<HarnessConfig>` 相对于配置文件目录标准化路径，并拒绝原始 secret。

- [x] 为合法配置编写测试，覆盖 `testCommand` 和 `outputLimits`、相对路径标准化、缺失 `testCommand`、非法输出限制、原始 `apiKey`、越出工作区的 memory/trace path。
- [x] 证明 `HarnessConfigInput` 可省略 `memory` 和 `trace`，并默认到 `<canonicalWorkspace>/.harness/memory.json` 与 `<canonicalWorkspace>/.harness/traces`。
- [x] 证明显式相对 `memory.path` 和 `trace.path` 相对于配置文件目录解析，且必须仍位于工作区内。
- [x] 证明所有配置对象均为 strict，未知字段被拒绝。
- [x] 证明 Zod 解析剥离字段前，嵌套对象中的敏感 key 会被递归拒绝。
- [x] 敏感 key 测试将对象 key 转小写并移除 `_`、`-`、`.`；精确拒绝规范化后的 `apikey`、`token`、`secret`、`password`，但不拒绝 `tokenLimit` 等仅包含子串的 key。
- [x] 所有测试路径使用 `os.tmpdir()` 和 `path.join()`，并在 `afterEach` 或 `finally` 中删除临时目录。
- [x] 运行 `npm test -- tests/config/config.test.ts`；预期失败。
- [x] 实现 Zod schema，要求 `testCommand`、`outputLimits.stdoutChars`、`outputLimits.stderrChars`、`outputLimits.fileContentChars`。
- [x] 每个 Zod 配置对象使用 `.strict()`，按策略拒绝未知字段。
- [x] 在 schema 解析前，使用上述精确规范化算法递归扫描原始 JSON 的敏感 key。
- [x] 定义可选 `memory.path`、`trace.path` 的 `HarnessConfigInput`；定义要求绝对 `memory.path`、`trace.path` 的规范化 `HarnessConfig`。
- [x] 相对于配置文件目录解析 `workspaceRoot`。
- [x] 相对于配置文件目录解析显式 `llm.mockScriptPath`、`memory.path`、`trace.path`。
- [x] 省略 `memory` 或 `trace` 时，默认到 `<canonicalWorkspace>/.harness/memory.json` 和 `<canonicalWorkspace>/.harness/traces`。
- [x] 规范化后，确保显式与默认 runtime path 均位于工作区内。
- [x] Task 2 对不存在的 config-owned path 使用 lexical normalization；工具路径的完整 symlink escape 和 nearest-existing-parent canonicalization 属于 Task 5 governance。
- [x] 将 `harness.config.example.json` 更新为：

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

- [x] 运行 `npm test -- tests/config/config.test.ts` 和 `npm run typecheck`；预期 PASS。
- [x] 提交：`feat: add validated harness config`。

Task 2 完成提交：`def876b37cee1392ae256390f8588606594aa7cc`。

## Task 3：动作解析与 ScriptedMockLLM

**文件：** 创建 `src/llm/provider.ts`、`src/llm/actionParser.ts`、`src/llm/scriptedMock.ts`、`tests/llm/actionParser.test.ts`、`tests/llm/scriptedMock.test.ts`。

**接口：** `LLMProvider.next(input): Promise<LlmOutput>`；`parseAgentResponse(output: LlmOutput, enabledTools: ToolName[], round: number): AgentDecision`；`ScriptedMockLLM.next(input): Promise<LlmOutput>`。

- [x] 为 `done`、合法 tool call、未知工具、禁用工具、非法 JSON、缺失字段、非法参数以及带额外 `command` 的 `run_tests` 编写 parser 测试。非法响应必须返回嵌套 `AgentDecision.action.type = "invalid"`，而不是抛异常。
- [x] 编写 mock 测试：第二个 script step 仅在输入出现 `feedbackClassification: "test_failure"` 和 `contextContains: "TEST_FAILURE"` 后返回。
- [x] 编写 mock/parser 集成测试，证明 `ScriptedMockLLM.next()` 返回原始 `LlmOutput`。
- [x] 在同一测试中，将该输出传给 `parseAgentResponse()`，并断言解析后的嵌套 decision shape。
- [x] 运行 `npm test -- tests/llm`；预期失败。
- [x] 实现 Zod action schema 与可脱敏的 raw capture。
- [x] 定义严格工具参数 schema：`read_file { path }`、`write_file { path, content }`、`run_command { command }`、`run_tests {}`。
- [x] 实现 `ScriptedMockLLM` 输入断言：`feedbackClassification`、`contextContains`、`lastTool`、`lastStopReason`。
- [x] 运行 `npm test -- tests/llm` 和 `npm run typecheck`；预期 PASS。
- [x] 提交：`feat: add deterministic llm contracts`。

Task 3 完成提交：`2b7ea07027eb32eda41b09d9ab9e4e0e9ae52190`。

## Task 4：Tool Registry、文件工具、命令工具与 run_tests

**文件：** 创建 `src/tools/toolTypes.ts`、`src/tools/toolRegistry.ts`、`src/tools/fileTools.ts`、`src/tools/commandTools.ts`、`tests/tools/tools.test.ts`。

**接口：** `ToolRegistry.dispatch(action: Extract<Action, { type: "call_tool" }>, config: HarnessConfig): Promise<ToolResult>`；注册工具为 `read_file`、`write_file`、`run_command`、`run_tests`。

- [x] 编写 parser 层测试，证明禁用工具、未知工具和带额外参数的 `run_tests` 会成为嵌套 `Action.type = "invalid"`。
- [x] 编写 registry 测试，证明只有已校验的 `call_tool` action 能进入 dispatch。
- [x] 编写工具测试，证明 `read_file`、`write_file` 遵守 `outputLimits.fileContentChars`，process stdout/stderr 使用 `[TRUNCATED]` 截断，命令 timeout 返回 `timeout`，`run_tests` 执行 `config.testCommand`。
- [x] 运行 `npm test -- tests/tools/tools.test.ts`；预期失败。
- [x] 实现真实的 `Map<ToolName, ToolHandler>` registry，并按 `enabledTools` 过滤。
- [x] 将 `read_file`、`write_file`、`run_command`、`run_tests` 实现为独立 handler；`run_tests` 可复用进程执行 helper，但必须返回 `tool: "run_tests"`。
- [x] 运行 `npm test -- tests/tools/tools.test.ts`；预期 PASS。
- [x] 提交：`feat: add tool registry and core tools`。

Task 4 完成提交：`bee1a72c87986e071a31fb15ddd44161426b69c1`。

Task 4 外部审查修复提交：`4658247a6dafae9a794f545e1ddd89d01131cfe3`。覆盖总长度截断、使用共享 action schema 的严格 registry action 校验、POSIX 进程树 timeout，以及 Task 2 symlink workspace/runtime path 行为。

## Task 5：工作区边界、危险命令与审批状态

**文件：** 创建 `src/governance/pathPolicy.ts`、`src/governance/commandPolicy.ts`、`src/governance/governance.ts`、`src/approvals/approvalStore.ts`、`src/approvals/runSnapshotStore.ts`、`tests/governance/governance.test.ts`、`tests/approvals/runSnapshotStore.test.ts`。

**接口：** `GovernanceEngine.evaluate(action, state): Promise<GovernanceDecision>`；`ApprovalStore` 按 `runId` 持久化审批状态；`RunSnapshotStore.save/load/acquireClaim/consume/releaseClaim/delete` 持久化并恢复 `PendingRunSnapshot`。

- [x] 编写测试：`foo/../.harness/memory.json` 受保护路径拒绝、symlink escape 拒绝、命令 allow、危险命令 deny、需要审批的命令、approve 恢复状态、reject 状态。
- [x] 运行 `npm test -- tests/governance/governance.test.ts tests/approvals/runSnapshotStore.test.ts`；预期失败。
- [x] 实现 canonical path 检查：存在路径使用 realpath；新写入路径对最近存在父目录 realpath，并拼接完整未解析后缀；最终 canonical path 必须位于 canonical workspace 内。
- [x] 拒绝 agent 写入受保护的 `.harness/` runtime path。
- [x] 实现命令分类器，覆盖工作区外递归删除、权限提升、凭据打印/导出、网络发布/部署命令和审批策略匹配。
- [x] 将 pending approval 持久化到 `.harness/approvals/`。
- [x] 将可恢复 run snapshot 持久化到 `.harness/runs/<run-id>.json`。
- [x] 运行 `npm test -- tests/governance/governance.test.ts tests/approvals/runSnapshotStore.test.ts`；预期 PASS。
- [x] 提交：`feat: add governance and approval state`。

Task 5 完成提交：`98ed65dc52827fa75fc0e26d00d459e22990dfc7`。

Task 5 审查修复提交：`563cc1c316f6a2cfcd109686376fb4590f5b6a55`。覆盖相对工作区外递归删除、多目标递归删除和裸 `env`/`printenv` 凭据暴露命令拒绝。

Task 5 外部分支审查修复提交：`1a999e67dbc0f859f53472b4c6af3d75c69215d5`。覆盖带引号递归删除的 fail-closed 解析、Windows x64 递归删除形式、token-sequence 审批策略匹配、Provider 前缀凭据输出拒绝，以及允许工作区内递归删除时的 CMD 选项处理。

## Task 6：Memory、Trace 与脱敏

**文件：** 创建 `src/memory/memoryStore.ts`、`src/trace/redact.ts`、`src/trace/traceStore.ts`、`tests/memory/memory.test.ts`、`tests/trace/trace.test.ts`。

**接口：** `MemoryStore.loadContext(): Promise<ContextMessage[]>`；`TraceStore.append(runId, entry): Promise<void>`；`TraceStore.read(runId): Promise<TraceEntry[]>`；`redactSecrets(value, secrets): unknown`。

- [x] 编写测试：缺失 memory 初始化、非法 memory JSON 在主循环前失败、固定 context 注入顺序、checkpoint 写入、增量 trace 持久化、fatal trace 持久化，以及 `AgentDecision.raw`、secret 字段和已配置 secret 值脱敏。
- [x] 运行 `npm test -- tests/memory tests/trace`；预期失败。
- [x] 实现 JSON memory，在 context 中先注入 `project_notes`，再注入 `checkpoints`。
- [x] 每次状态变化均持久化 append-only trace entry，而不是只在运行结束时写入。
- [x] 确保 trace 和 memory path 默认到受保护的 `.harness/` 路径。
- [x] 运行 `npm test -- tests/memory tests/trace`；预期 PASS。
- [x] 提交：`feat: add memory and trace stores`。

Task 6 完成提交：`eb8bf033db9ffb993c137818e196c14c74e193f0`。

Task 6 审查修复提交：`c2f0615569371b260b6907430e658dc07c0af300`。覆盖串行 trace append 与安全 trace run id 处理。

## Task 7：确定性反馈、Sensor Report、重试与无进展

**文件：** 创建 `src/feedback/processSensor.ts`、`src/feedback/classifier.ts`、`src/feedback/fingerprint.ts`、`src/feedback/retryPolicy.ts`、`tests/feedback/feedback.test.ts`。

**接口：** `buildSensorReport(toolResult, outputLimits): SensorReport`；`classifyFeedback(input): FeedbackResult`；`NoProgressTracker.record(fingerprint): boolean`。

- [x] 编写测试：pass、test failure、command error、timeout、guardrail blocked、approval required、approval rejected、invalid action、稳定 failure summary、稳定截断，以及达到阈值后的 no-progress。
- [x] 编写 fingerprint 测试，证明 timestamp、run id、duration、trace id 和临时绝对路径不会改变 fingerprint。
- [x] 运行 `npm test -- tests/feedback/feedback.test.ts`；预期失败。
- [x] 为 `run_tests` 和命令结果实现 `ProcessResultSensor`，从常见输出模式提取 failed test，并生成有界摘要。
- [x] 实现固定 severity mapping，以及包含 `TEST_FAILURE`、`TIMEOUT`、`NO_PROGRESS` 等稳定 classification token 的 feedback context message。
- [x] 使用规范化 action + 规范化 tool result + 稳定 failure summary 实现 no-progress。
- [x] core 使用 no-progress 时，确保写入最终 `FeedbackResult` classification 和 trace entry。
- [x] 运行 `npm test -- tests/feedback/feedback.test.ts`；预期 PASS。
- [x] 提交：`feat: add deterministic feedback loop`。

Task 7 完成提交：`d7dfed052032dc183b06205f413f96d567c8bedd`。

Task 7 审查修复提交：`e1b286c934915e601c2b87fa75222d90ff54e913`。覆盖 timestamp 文本规范化、Jest failed-test 提取和缺省 exit-code summary。

Feedback 分支最终审查修复提交：`c68d4ec4e4c14b1ecb406c4b74add720fa42f55f`。覆盖 invalid-action retry recommendation、fingerprint 过度规范化和 memory checkpoint append 串行化。

## Task 8：HarnessCore 完整循环

**文件：** 创建 `src/core/context.ts`、`src/core/harnessCore.ts`、`tests/core/harnessCore.test.ts`。

**接口：** `new HarnessCore({ config, llm, tools, governance, feedback, memory, trace, approvals, snapshots })`；`run`、`approvePendingAction(runId, approvalId)`、`rejectPendingAction(runId, approvalId)`。

- [x] 编写集成测试，覆盖 config -> memory -> context -> LLM -> LlmOutput -> parse action -> maxRounds -> governance -> tool registry -> ToolResult -> feedback -> trace -> feedback reinjection -> next/stop。
- [x] 包含测试，证明 pass 不会完成，直到后续 `done`；invalid action 会作为 feedback 再注入；危险动作不会进入 tools；审批恢复同一 run；拒绝会记录 feedback；fatal error 仍会创建 trace。
- [x] 增加跨进程审批恢复测试：第一个 `HarnessCore` 到达 pending 后丢弃该实例；创建新的 `HarnessCore`，加载 `.harness/runs/<run-id>.json`，使用公开 `approvalId` 批准，并验证同一 run id、round count、trace id、Provider cursor 和 retry state 继续。
- [x] 运行 `npm test -- tests/core/harnessCore.test.ts`；预期失败。
- [x] 实现确定性 context 顺序：system rules、config summary、memory、goal、prior observations。
- [x] 在 core 而不是 governance 中实现 max rounds 与 wall-clock budget guard。
- [x] 审批 pending 时，同时保存 approval state 和 `PendingRunSnapshot`，包含 `approvalId`、runtime config identity、retry state、elapsed budget、Provider state。
- [x] approve/reject 时要求 `(runId, approvalId)`，获取 exclusive claim，校验 approval record，加载 snapshot，校验 snapshot generation，校验 runtime config identity，恢复 Provider/retry state，消费匹配 snapshot，再继续或拒绝。
- [x] 对 consume 前的 request-level error 保留 snapshot 与 pending approval state，包括 stale generation、runtime mismatch、approval-store 校验失败和 Provider restore 失败。
- [x] 将 duplicate/stale approval request 作为 request-level failure，不向权威 run trace 写入 `fatal_error`。
- [x] terminal approval 或 rejection 后的重复 approve/reject 返回 request-level `approval_not_pending`；不追加 `fatal_error`、不重复执行工具、不返回随机新 trace id。
- [x] pending approval 但 snapshot 缺失时返回 request-level `approval_snapshot_unavailable`；保留 pending approval state，不追加 `fatal_error`。
- [x] 消费 snapshot 前校验 feedback retry policy、canonical memory path、canonical trace path、OpenAI-compatible `credentialRef` 等 runtime identity 字段。
- [x] approve 时至多执行一次 pending action，保留 elapsed budget 和 retry state，并在 dispatch 前删除已消费 snapshot。
- [x] 按 `RunStopReason` 精确实现 stop reason。
- [x] 返回完整 `RunResult`：`runId`、`status`、`stopReason`、`rounds`、`traceId`、`finalMessage`、`summary`、可选 `approvalId`。
- [x] 运行 `npm test -- tests/core/harnessCore.test.ts`；预期 PASS。
- [x] 提交：`feat: add harness core loop`。

Task 8 完成提交：`728ea216b64d5ba317caa7ce338862991bfc3b83`。

Task 8 审查修复提交：`5ea4415d55c0769b8088fc3bb87ed17bfbdd0656`。覆盖通过 `FeedbackEngine` 集中处理 terminal feedback、一致的 `RunResult.finalMessage`、精确恢复 retry state、延续 elapsed budget，以及确定性 wall-clock guard 覆盖。

## Task 9：Mock 机制 Demo 与 E2E 验收

**文件：** 创建 `src/demos/scenarios.ts`、`tests/acceptance/mechanisms.test.ts`、`examples/mock-scripts/*.json`。

**接口：** 一次性场景使用 `runDemoScenario(name): Promise<{ runResult: RunResult; traceEntries: TraceEntry[] }>`；managed approval-flow 生命周期使用 `startDemoSession(name)`，提供 `start`、`readTrace`、`approve`、`reject`、`dispose`。

- [x] 编写检查真实行为而非 demo 名称字符串的验收测试：guardrail action 没有 tool result；feedback correction 中失败测试反馈先于修正写入；no-progress 以 `no_progress` 停止；approval flow 到达 `waiting_for_approval`，随后通过 managed session 恢复或拒绝同一个 pending run。
- [x] 运行 `npm test -- tests/acceptance/mechanisms.test.ts`；预期失败。
- [x] 使用 `ScriptedMockLLM` 和一次性工作区实现预定义 demo 场景。
- [x] 确保所有 demo 离线运行，不发起真实 Provider 调用。
- [x] 运行 `npm test -- tests/acceptance/mechanisms.test.ts`；预期 PASS。
- [x] 提交：`test: add deterministic mechanism demos`。

Task 9 完成提交：`e53ca8e4dd894d41c2baac50a2ff95defef5de81`。

Task 9 审查修复提交：`6db286c0645a8981f61af542251867be5a4c5b40`。覆盖基于模块位置的 mock script 解析，并增加外部 CWD 回归测试。

集成最终审查修复提交：`8ac71bcf01dbafd0c0104d412f74c3b626081412`。覆盖审批恢复时持久化 ScriptedMockLLM Provider state、exclusive snapshot claim、保留 replacement snapshot，以及重复 governance deny 的 no-progress 终止。

集成定向复审修复提交：`73a1f16213a223b3a4b1507082d9a198e08effe0`。覆盖审批 generation 绑定，使 stale approval retry 无法执行后续 pending action。

PR #4 外部审查修复提交：`e9e752dd6adeef782c0af3d0c4df8dc2542e9e6e`。覆盖每次 run 的 feedback retry-state 隔离、production `createFeedbackEngine`、审批恢复前 canonical runtime config identity 校验、直接 Core composition 时相对 workspace root 的 mock script identity 解析、分离 claim/load/validate/consume 生命周期、stale/conflict/consume-failure 等 request-level 审批错误不污染 fatal trace、consume 后持久化审批状态且不产生重复 fatal terminal trace、managed 可恢复审批 demo session、公开 `(runId, approvalId)` 审批 API 契约，以及批准后 no-progress 只写一个 terminal trace。V0 权衡：为保持 at-most-once 语义，snapshot consume 后、获批动作 dispatch 前或期间发生硬进程崩溃时，不自动恢复。

PR #4 terminal approval/runtime identity 审查修复提交：`43257b595607db3425ae5da641511712d86dbd7b`。覆盖 terminal approval/rejection 后重复 approve/reject 返回 `approval_not_pending` request-level error、pending approval 缺失 snapshot 返回 `approval_snapshot_unavailable`、这些请求错误不污染 fatal trace 或重复执行工具，以及 `feedbackRetryPolicy`、canonical `memory.path`、canonical `trace.path`、OpenAI-compatible `credentialRef` 的 runtime identity 覆盖。

PR #4 docs-only 崩溃权衡澄清提交：`a3312aeaa432ad2150dfe0c00b1d969f4ab66488`。当前 file-claim 设计通过 catch 路径为普通异常和 request-level error 释放 claim，但 V0 不会自动恢复 exclusive claim 获取后的硬进程终止。若硬崩溃发生在 snapshot consume 前，snapshot 与 pending approval 仍被保存，但遗留 claim 可能需要 operator 显式清理后才能重试。若发生在 snapshot consume 后、获批动作 dispatch 前或期间，V0 不自动 replay 动作，以保持 at-most-once 语义。claim lease、TTL、PID 检查和自动 stale-claim recovery 不属于 V0。

## Task 10：实验性 OpenAI-Compatible Provider

**文件：** 创建 `src/llm/openaiCompatible.ts`、`tests/provider/openaiCompatible.test.ts`。

**接口：** `new OpenAICompatibleProvider({ baseUrl, model, credentialRef, timeoutMs, credentials, transport }): LLMProvider`；返回 `LlmOutput` 而不是 `AgentDecision`。

- [x] 编写成功测试：mock HTTP transport 接收一次非流式请求，Provider 返回包含 `message`、原始 `action` 和 `raw` 的 `LlmOutput`。
- [x] 编写 HTTP 非 2xx 测试：transport 返回 500，Provider 抛出标准化 Provider error，且不泄漏 credential。
- [x] 编写 transport-error 测试：transport reject，Provider 返回标准化 error type。
- [x] 编写 timeout 测试：fake clock 或 timeout transport 产生固定 timeout error。
- [x] 编写空响应测试：缺失 message/action 时成为标准化 Provider error。
- [x] 编写 invalid-action JSON 测试：Provider 仍返回原始 `LlmOutput`；后续 `parseAgentResponse()` 创建嵌套 `invalid_action`。
- [x] 运行 `npm test -- tests/provider/openaiCompatible.test.ts`；预期失败。
- [x] 实现单轮非流式请求转换。
- [x] 实现响应到 `LlmOutput` 的转换。
- [x] 实现固定 timeout 与基础错误标准化。
- [x] 运行 `npm test -- tests/provider/openaiCompatible.test.ts` 和 `npm run typecheck`；预期 PASS。
- [x] 提交：`feat: add experimental openai provider`。

Task 10 完成提交：`dc6e53e67a9eee323bab4b02e73d87b2317192e3`。

Task 10 审查修复提交：`ad09b8bc21b4a233054344e50be218cee502b98e`。覆盖含 credential 的 HTTP/transport failure 测试、确定性 fake-timer timeout、缺失 message 响应，以及不泄漏 secret 的 Provider-shaped transport error 标准化。

## Task 11：CredentialStore 与首次运行凭据流程

**文件：** 创建 `src/credentials/store.ts`、`src/credentials/osKeychain.ts`、`src/credentials/envStore.ts`、`.env.example`；修改 `.gitignore`；创建 `tests/credentials/credentials.test.ts`。

**接口：** `CredentialStore.set(ref, secret)`、`CredentialStore.get(ref)`、`CredentialStore.status(ref)`、`CredentialStore.clear(ref)`；OS keychain adapter 为 lazy-loaded。

- [x] 使用 test double 为 set/status/get/clear 编写 OS keychain contract test。
- [x] 编写 lazy-load 测试，证明 mock-only 命令不会 import 或初始化 native keychain adapter。
- [x] 为 `OPENAI_API_KEY` 风格来源编写 environment fallback 测试。
- [x] 编写 `.env` fallback 测试：输出明文风险警告，对外只报告 present/missing。
- [x] 编写首次运行测试：交互式缺失 credential 时提示隐藏输入，并通过 `CredentialStore` 保存。
- [x] 编写非交互缺失 credential 测试：在 LLM 调用前失败，打印 setup command，且不回显 secret。
- [x] 运行 `npm test -- tests/credentials/credentials.test.ts`；预期失败。
- [x] 实现凭据解析顺序：OS keychain → environment 或 `.env` → missing。
- [x] 将 `.env` 加入 `.gitignore`，并创建仅含变量名的 `.env.example`。
- [x] 运行 `npm test -- tests/credentials/credentials.test.ts`；预期 PASS。
- [x] 提交：`feat: add credential store`。

Task 11 完成提交：`4be2d88cf497987db5ef5994128285a8a2d4f8e5`。

Task 11 审查修复提交：`d94d82dc8636ec4ca419d92e5e3677673db650a1`。覆盖 keychain load/read 失败时继续 environment 与 `.env` fallback、默认 native module lazy-load 覆盖，以及 public credential status 仅返回 present/missing。

## Task 12：可用 CLI

**文件：** 创建 `src/cli/index.ts`、`tests/cli/cli.test.ts`；修改 `package.json`。

**接口：** 命令包括 `harness run --config <path> "<goal>"`、`harness demo <scenario>`、`harness trace <run-id>`、`harness config validate --config <path>`、`harness provider check --config <path>`、`harness provider credential set/status/clear <ref>`、`harness approve <run-id> <approval-id>`、`harness reject <run-id> <approval-id>`。

- [x] 使用 fake 编写 CLI 测试，验证每个命令调用正确的 core/provider/credential 接口，并返回稳定退出码 `0`、`1`、`2`、`3`、`4`。
- [x] 包含审批 CLI 契约测试，证明 `approve` 和 `reject` 将公开 `approvalId` generation token 传给 `HarnessCore`，且不读取私有 approval-store 文件。
- [x] 包含 demo CLI 测试，断言返回的 `RunResult` 与 trace summary，而不是固定 dummy string。
- [x] 运行 `npm test -- tests/cli/cli.test.ts`；预期失败。
- [x] 实现连接真实模块的 Commander 命令。
- [x] 确保 `provider credential set` 使用隐藏输入，绝不回显 secret。
- [x] 确保 `trace` 按 run id 读取持久化轨迹。
- [x] 增加 Windows binary CI 所需的 `--version` 命令和 smoke 行为。
- [x] 运行 `npm test -- tests/cli/cli.test.ts` 和 `npm run build:server`；预期 PASS。
- [x] 提交：`feat: add functional cli`。

Task 12 完成提交：`b3f8f9b083b6c4767199f2a317ef46ab292c0a6b`。

Task 12 审查修复提交：`ff6bcef63e6c4767199f2a317ef46ab292c0a6b`、`340b1aff2766e6f3d03b9e46c1a6e149b8f52b5d`。覆盖未知命令退出码 2、credential 命令错误不泄漏 secret、help 退出语义、credential status/clear/provider-check/hidden-prompt 覆盖，以及 `--help` 作为 `--` 后位置参数时保留真实命令失败。

## Task 13：Fastify Web API

**文件：** 创建 `src/web/server.ts`、`src/web/start.ts`、`tests/web/server.test.ts`、`tests/web/publicMode.test.ts`。

**接口：** `createServer(options): FastifyInstance`；端点包括 `GET /api/scenarios`、`POST /api/run-demo`、`GET /api/run/:id`、请求体含 `approvalId` 的 `POST /api/run/:id/approve`、请求体含 `approvalId` 的 `POST /api/run/:id/reject`、`GET /healthz`。

- [x] 编写 `/healthz` 测试，期望 status 200，且不初始化 credential/provider。
- [x] 编写 scenarios endpoint 测试，只期望预定义 scenario id。
- [x] 编写 run-demo endpoint 测试，期望共享 demo/core 路径返回 `{ runResult, traceEntries }`。
- [x] 编写 run lookup 测试，按 `runId` 查找 trace。
- [x] 编写 approve/reject endpoint 测试，期望调用 `approvePendingAction(runId, approvalId)` 和 `rejectPendingAction(runId, approvalId)`。
- [x] 编写 public-mode 测试，证明任意 scenario id、用户命令、项目路径、mock script、上传和真实 Provider config 均被拒绝。
- [x] 运行 `npm test -- tests/web/server.test.ts tests/web/publicMode.test.ts`；预期失败。
- [x] 使用 demo/core service 依赖注入实现 `createServer()`。
- [x] 实现 `src/web/start.ts`，监听 `process.env.PORT ?? 3000`。
- [x] 存在时从 `dist/web` 提供静态 WebUI 文件。
- [x] 运行 `npm test -- tests/web/server.test.ts tests/web/publicMode.test.ts` 和 `npm run build:server`；预期 PASS。
- [x] 提交：`feat: add web api`。

Task 13 完成提交：`1d4854fab5cccd012814a9ea3917be5f93748178`、`1c962b5`。

Task 13 审查修复提交：`5634b606f837e5990dd42773ef3dbf42d1fc2641`。覆盖 approve/reject 的结构化 `ApprovalRequestError` HTTP mapping，以及删除误跟踪的 `.superpowers/sdd/` scratch artifact。

## Task 14：React WebUI

**文件：** 创建 `vite.config.ts`、`src/web/app/index.html`、`src/web/app/main.tsx`、`src/web/app/App.tsx`、`tests/web/webui.test.ts`。

**接口：** WebUI 只调用 Fastify API；不包含直接 Provider、filesystem 或 tool 逻辑。

- [x] 使用 React Testing Library 编写 UI 测试，覆盖 scenario select、Run button、status region、trace list、feedback classification 展示、stop reason 展示，以及 pending 时的 approve/reject 控件。
- [x] 运行 `npm test -- tests/web/webui.test.ts`；预期失败。
- [x] 创建带 React plugin 的 `vite.config.ts`，设置 `root: "src/web/app"`、`build.outDir: "../../../dist/web"`。
- [x] 创建仅含一个 `root` 元素的 `src/web/app/index.html`。
- [x] 创建使用 React `createRoot` 的 `main.tsx`。
- [x] 创建一个操作屏式 `App.tsx`：scenario select、Run、当前状态、逐轮 decision/action、governance result、tool result、feedback classification、stop reason、pending approve/reject 控件。
- [x] 样式保持克制、可检查；不增加 router、账户流程、编辑器、项目管理或独立业务逻辑。
- [x] 运行 `npm test -- tests/web/webui.test.ts` 和 `npm run build:web`；预期 PASS。
- [x] 提交：`feat: add webui screen`。

Task 14 完成提交：`3cca93e32bca75d39ced4edb8fd4a7f3101a0936`。

Task 14 审查修复提交：`fdace666c7f9522288a44a6a17e244f0e03fa214`。覆盖任一审批请求 in-flight 时禁用 approve/reject 控件，以及 RTL 对携带公开 `approvalId` 的 approve/reject API 调用和刷新后 status/trace 的覆盖。

## Task 15：Windows 单文件二进制

**文件：** 创建 `scripts/build-binary.mjs`；修改 `package.json`；创建 `tests/packaging/binary.test.ts`。

**接口：** `npm run build:binary` 创建 `artifacts/nju-agent-harness-win-x64.exe`。

- [x] 编写 packaging 测试，要求 `@yao-pkg/pkg`、`node22-win-x64` 和输出路径 `artifacts/nju-agent-harness-win-x64.exe`。
- [x] 编写测试，要求 package config 或 build script 包含 keytar `.node` native asset 处理。
- [x] 编写测试，证明 Windows CI 列出 binary smoke 命令：`--version`、`config validate`、`demo guardrail-block`、`provider credential status`，以及测试 credential set/status/clear。
- [x] 运行 `npm test -- tests/packaging/binary.test.ts`；预期失败。
- [x] 使用 `@yao-pkg/pkg` 实现 `scripts/build-binary.mjs`。
- [x] 为 package tool 配置 keytar/native addon asset 处理。
- [x] 确保 mock-only 命令不会提前加载 keytar。
- [x] 增加实现说明要求：若 keytar 无法在单文件产物中工作，记录失败并替换为 Windows Credential Manager adapter。
- [x] 运行 `npm test -- tests/packaging/binary.test.ts`；预期 PASS。
- [x] 提交：`chore: add windows binary packaging`。

Task 15 完成提交：`066c1890e69c80dbac938f443a1729b1e2af1cc1`。

Task 15 审查修复提交：`e2a5347a64a45e1afd2dbc21449fd66d31e3c8bb`。修复 keytar native-addon packaging 覆盖，使测试解析真实 `package.json` 的 `pkg.assets`，而不是匹配 build-script 注释。

## Task 16：Docker 与 Render 公网 Demo 路径

**文件：** 创建 `Dockerfile`、`render.yaml`、`tests/packaging/docker.test.ts`；修改 `README.md`。

**接口：** Docker image 从源码构建并在 `$PORT` 启动 Web service；Render 使用 mock-only 模式。

- [x] 编写 Dockerfile 测试，要求 `npm ci`、`npm run build`、`MOCK_ONLY=true`、`EXPOSE 3000` 和 Web service command，而不是一次性 CLI demo。
- [x] 编写 Render config 测试，要求 Docker Web Service 和 `MOCK_ONLY=true`。
- [x] 编写 smoke script 测试，要求 docker build、带 `PORT` 的 docker run、`/healthz` 200，以及预定义 demo API 调用。
- [x] 运行 `npm test -- tests/packaging/docker.test.ts`；预期失败。
- [x] 使用 Node 22 Linux x64 image 实现 Dockerfile。
- [x] 为单实例 mock-only Web service 实现 `render.yaml`。
- [x] 记录 Render 部署步骤和最终 README URL 替换要求。
- [x] 运行 `npm test -- tests/packaging/docker.test.ts`；预期 PASS。
- [x] 提交：`chore: add docker render path`。

Task 16 提交：`9e4a5be73de15c42329730bfede6dcca98810905`。增加 Docker 源码构建、Render mock-only 服务配置、确定性 packaging 测试、smoke script 和 README 部署说明。

Task 16 审查修复提交：`bb73fc4fed7a70be96c5c693e67b536b264d2ec9`。增加严格 `.dockerignore`，覆盖 host dependency、本地 secret、runtime state、trace/build/artifact 输出、VCS metadata 和本地工具 cache；使用有界 `/healthz` readiness 与精确 HTTP 200 验证强化 `scripts/docker-smoke.sh`。

Task 16 定向复审后无问题。剩余非阻塞说明：`.dockerignore` 可在以后扩展非常见 credential bundle extension，但当前 V0 secret/runtime/build 排除要求已满足。

## Task 17：双 CI、README、证据与最终交付门禁

**文件：** 创建 `.github/workflows/ci.yml`、`.gitlab-ci.yml`、`docs/verification/ci.md`、`REFLECTION.md`、`tests/ci/ci.test.ts`、`tests/docs/readme.test.ts`；修改 `README.md`、`AGENT_LOG.md`、`SPEC_PROCESS.md`、`package.json`。

**接口：** GitHub Actions、包含 `unit-test` 的 NJU GitLab CI、最终交付证据文档、README 交付章节和学生反思骨架。

- [x] 编写 CI 测试，要求 GitHub Actions 运行 `npm ci`、`npm run ci:offline`、确定性 demo、Windows binary smoke 命令、binary artifact upload 和 Docker build。
- [x] 编写 CI 测试，要求 `.gitlab-ci.yml` 包含 `unit-test` job，并调用同一个 `npm run ci:offline` script。
- [x] 编写 README 测试，覆盖项目概述、安装、运行、WebUI、分发、目录结构、安全边界、部署 URL、第三方依赖/许可证、未签名二进制警告和 CI 证据链接。
- [x] 编写交付文档测试，要求 `docs/verification/ci.md` 包含 GitHub Actions URL、NJU GitLab pipeline URL 或截图引用、commit hash、最终状态、Windows binary artifact 名称、Docker build 状态和 Render URL。
- [x] 运行 `npm test -- tests/ci tests/docs`；预期失败。
- [x] 增加使用 `npm ci` 和 `npm run ci:offline` 的 GitHub Actions 与 `.gitlab-ci.yml`。
- [x] 增加带空字段的 `docs/verification/ci.md`，要求最终交付时填写。
- [x] 更新 README：直接依赖用途/许可证表、未签名二进制警告、Docker/Render 部署说明，以及最终交付时不得保持 pending 的公网 mock-only WebUI URL 字段。
- [x] 只创建 `REFLECTION.md` 骨架，明确 1500-2500 中文字正文必须由学生本人撰写。
- [x] 增加 Final Delivery Gate 指令：推送到 GitHub 与 NJU GitLab；等待最终流水线；记录真实 run URL 与 commit hash；下载并运行 Windows artifact；部署 Render；验证 `/healthz`；运行预定义公网 mock demo；将真实 URL 写入 README；将真实 CI 数据写入 `docs/verification/ci.md`；确认学生本人撰写 `REFLECTION.md`。
- [x] 对运行时验证候选完成 `npm run ci:offline`、`npm run build`、`npm run build:binary`、全部机制 demo 与公网部署检查。Docker build 由 GitHub Actions 成功覆盖，Render `/healthz` 与预定义 mock demo API 已公网验证；本地 Docker build/run 因开发机未安装 Docker 而未伪造通过。证据见后文“2026-08-05 — 最终证据收口”与 `docs/verification/`。
- [x] 在不代写学生 reflection 正文的前提下，提交并核验运行时最终交付证据，清除旧占位符；运行时验证候选为 `07e7976942f54db3e0206bde6c1608474b9e92d9`，对应 GitHub Actions run #30994601454 与 NJU GitLab pipeline #317991 均 PASS。
- [ ] 学生本人完成 `REFLECTION.md` 1500–2500 中文字正文后，将 reflection 与必要证据作为最终提交推送到 GitHub 与 NJU GitLab。
- [ ] 确认上述 **reflection 最终提交** 对应的最新 GitHub Actions 与 NJU GitLab `unit-test` 均 PASS；不得使用较早运行时验证候选的流水线代替最终提交 CI 证据。
- [x] 提交：`docs: add ci evidence and final delivery gate`。

Task 17 提交：`fae9940939c24ce5c2c04837bd4c180d9fd7fce8`。增加双 CI 配置、确定性 demo script、README 交付章节、最终证据占位符、reflection 骨架、CI/docs 测试，以及完整 Vitest suite 的 CI 稳定性设置。

Task 17 审查修复提交：`0e7e35d095bff29e90d7a7dfbdb2e3805d99a1b8`。增加 Windows binary smoke exit code 的 RED 覆盖和 workflow 检查，以及 GitLab Docker-in-Docker 连接变量和 README smoke exit 预期。

最终分支审查修复提交：

- `f7dea6ef2c60d95291490352da15a15b5c299248`：增加 CLI 回归覆盖与 composition wiring，使 OpenAI-compatible Provider credential 与 `JsonTraceStore` 脱敏共享，不能通过解析后的 LLM message/action 泄漏到持久化 trace。
- `52c2433952ce995dbb7ad76684c5031087e1bf8d`：将同一已配置 secret 的脱敏扩展到 `JsonMemoryStore` checkpoint 与 `FileRunSnapshotStore` pending snapshot，并增加 memory 与 approval snapshot persistence 的 RED 覆盖。
- `df6e60099e9fa16385b3065015141137a090eb3c`：使用同一 resolved Provider secret list 脱敏 CLI JSON `RunResult` 输出，并强化 snapshot 覆盖，证明脱敏前持久化 pending action 中确实包含 secret。
- `dbf55e71d9d0d834694c85c64e2247ea700ab34f`：使用同一已配置 secret list 脱敏持久化 approval record，并收窄字段名脱敏，使非 secret `credentialRef` runtime identity 保持可恢复。

Pre-PR 审查修复提交：`f66325439eeb6e72a574c6b23c6713a07ad28831`。修复使用 `AbortSignal` 取消 OpenAI-compatible timeout、默认 fetch transport 对非 JSON HTTP error 的分类，以及对含 secret 的 pending approval 可执行状态进行 fail-closed 处理，使原始 secret 不被持久化，且后续不会执行已脱敏 placeholder action。

Pre-PR 定向审查修复提交：`5ed0d2e416d741882fb5f6fbae232b251d7b1496`。修复 snapshot-only secret 顺序缺陷：先保存/验证可恢复 snapshot，再写 approval record；approval persistence 失败时回滚 snapshot。

Pre-PR CI 稳定性修复提交：`d14c213ada457c16c3822b0b244f0a9264df87f6`。增加 RED CI 配置覆盖，要求 Vitest 离线 suite 使用一个 worker；随后设置 `maxWorkers: 1`，避免慢 jsdom WebUI project 在完整本地/CI suite 中间歇性饿死 server tests。

Task 17 的运行时交付证据已在后文“2026-08-05 — 最终证据收口”完成；课程最终提交仍保持开放，直到学生本人完成 `REFLECTION.md` 正文，并在该 reflection 最终提交上确认 GitHub Actions 与 NJU GitLab `unit-test` 均 PASS。

## 2026-08-05 — Task 17 完成后：移除 GitLab DinD 并同步契约

**背景：** 原 Task 17 计划要求 GitLab CI 使用 `docker:27-dind` 包含 Docker build job。修复提交 `0e7e35d` 为此增加了 `DOCKER_HOST` 与 `DOCKER_TLS_CERTDIR` 变量。

**运行时发现：** NJU GitLab 共享 runner 执行 Docker-in-Docker job 时，DinD service 因 mount permission denied 失败。Docker daemon 未监听 2375/2376 端口。这不是 Dockerfile 构建失败——Dockerfile 本身正确，并在 GitHub Actions 上成功构建。根因是 NJU GitLab 共享 runner 缺少 DinD 所需的 `privileged` capability。

**人工决策（2026-08-05）：** 从 `.gitlab-ci.yml` 移除 DinD job。GitLab 范围收缩为课程要求的 `unit-test` job，执行 `npm ci`、`npm run ci:offline`、`npm run demo:deterministic`。Docker build、Windows binary build/smoke 和 artifact upload 继续由 GitHub Actions 覆盖。

**契约 RED/GREEN 验证：**

- RED：`tests/ci/ci.test.ts` 断言 `.gitlab-ci.yml` 不包含 `docker:27-dind` 或 `DOCKER_HOST`——GitLab CI 在提交 `ae2a74f` 简化后，该测试已经通过。
- GREEN：同一测试持续通过。测试现在验证真实意图：GitLab 运行包含离线测试和 demo 的 `unit-test`；Docker build 由 GitHub Actions 覆盖。

**文档同步范围：**

- `.gitlab-ci.yml`：删除未使用的 `package` stage，仅保留含 `unit-test` 的 `test` stage。
- `SPEC.md` §15：改为说明 GitHub Actions 覆盖 Docker build；NJU GitLab shared runner 不支持 privileged DinD。
- `README.md`：修订 CI 章节，明确平台职责。
- `tests/ci/ci.test.ts`：契约已经与新现实一致。
- `PLAN.md`：由本节记录决策与理由。
- `SPEC_PROCESS.md`：记录 post-spec 修订。
- `AGENT_LOG.md`：记录 operational log。

**当时剩余 pending：**

- Render 部署与最终证据提交。
- 学生本人撰写的 `REFLECTION.md` 正文。
- 最终交付提交的 GitHub Actions 与 NJU GitLab 流水线。

由于上述外部证据当时仍 pending，Task 17 在该阶段未标记为完全完成。

## 自审清单

- SPEC 覆盖：`SPEC.md` 中每个 V0 要求都映射到上面的一个或多个任务。
- 冷启动顺序：冷启动验证发生在 Task 1 前、正式实现前。
- 主要贡献：Task 7 和 Task 8 通过确定性测试证明 feedback classification、reinjection、retry 和 no-progress。
- 无空壳验收：CLI、demo、WebUI、Docker 和 CI 测试检查真实行为与共享 core 输出，而不是只检查固定文本或声明名称。
- 类型一致性：`RunResult`、`RunStopReason`、`GovernanceDecision`、`ToolResult`、`FeedbackResult` 与 SPEC 名称一致。
- 范围边界：没有任务将 non-goal 实现成 V0 验收要求。
- 分发：Windows x64 单文件 executable 是主要分发；Docker 是 Linux runtime 与 Render 部署路径。
- 交付：README、`REFLECTION.md`、`docs/verification/ci.md` 覆盖最终课程清单项。

## 2026-08-05 — Task 17 Render 证据与评审指南

**背景：** Phase 1 中，Render 部署留给人工操作。人工创建 Render Web Service，agent 负责公网验证。

**人工操作：**

- 使用 `render.yaml` 和 `Dockerfile`，从 `main` 分支创建 Render Web Service `nju-agent-harness-demo`。
- 设置 `MOCK_ONLY=true`、单个免费实例、健康检查 `/healthz`。
- 公网 URL：`https://nju-agentharness-demo.onrender.com/`。

**Agent 验证（2026-08-05）：**

- 14 项 API 测试全部通过：`/`、`/healthz`、`/api/scenarios`、4 个场景、approve/reject flow、6 项非法输入拒绝。
- 完整证据位于 `docs/verification/render.md`。

**示例配置缺陷修复：**

- `harness.config.example.json` 引用了不存在的 `examples/mock-script.json`。
- 创建 `examples/mock-scripts/basic-run.json`——一个读取 `README.md` 后完成的两轮 scripted mock。
- 增加 TDD 测试：mock script 存在性检查、完整 `harness run` 执行。
- RED：`basic-run.json` 不存在前，新测试失败。
- GREEN：创建脚本并更新配置后，测试通过。

**README 评审指南：**

- 顶部增加 Evaluator Quick Start，包含公网 URL 与 5 分钟验收路径。
- 增加完整 CLI 命令参考和退出码表。
- 增加带机制说明的 demo 场景表。
- 增加配置字段表和 Provider 示例。
- 扩展 WebUI 章节：API endpoint、安全边界、免费实例说明。
- 扩展 Distribution 章节：GitHub Actions artifact 下载说明。
- 根据已安装 package 的真实 license metadata，将依赖许可证拆为 Runtime / Web Build / Test / Packaging 类别。

**文档同步：**

- `SPEC.md`：更新所有“temporary”表述，反映已部署的 Render service。
- `docs/verification/render.md`：创建完整验证证据。
- `docs/verification/final-checklist.md`：创建课程要求符合性矩阵。
- `docs/verification/ci.md`：更新 Render 证据与 pending 状态。
- `README.md`：重写为评审者验收指南。
- `tests/docs/readme.test.ts`：更新为验证真实 Render URL、Evaluator Quick Start、`render.md`、`final-checklist.md`。
- `SPEC_PROCESS.md`：增加 post-implementation 修订章节。
- `AGENT_LOG.md`：增加 DELIVERY-002 日志条目。

**剩余 pending：**

- 学生本人撰写的 `REFLECTION.md` 正文。
- Reflection 提交上的最终 GitHub Actions + NJU GitLab CI 均 PASS。

## 2026-08-05 — 最终证据收口

**PR #6：** 以 merge commit `07e7976942f54db3e0206bde6c1608474b9e92d9` 合并。

**最终证据核对（本任务）：**

- GitHub Actions run #30994601454：PASS，3 个 job 全部通过。
- NJU GitLab pipeline #317991：PASS，`unit-test` PASS。
- GitHub Release 1.0：已验证；资产 `nju-agent-harness-win-x64.exe`（76,950,832 bytes，SHA-256 `B23EA583...`）。
- Render deploy SHA：`07e7976...`，由 Dashboard 人工确认。
- Render 状态：live。
- `origin/main` = `nju/main` = `07e7976...`，commit match 已确认。

**清理：**

- 删除交付文档中的所有陈旧占位符。
- 使用已完成运行时验证的候选证据更新 `docs/verification/ci.md`。
- 使用 deploy SHA 与 live 状态更新 `docs/verification/render.md`。
- 使用真实 PR 数、CI URL、Release asset、Render SHA 更新 `docs/verification/final-checklist.md`。
- 修正 README 的 Provider check 描述：检查 mock readiness，而不是网络可达性。
- 修正 README 配置表：使用扁平 `llm` 字段，而不是嵌套 `llm.openaiCompatible`。
- 修正 README `credentialRef` 描述：使用精确 key，而不是 `<REF>_API_KEY` 转换。
- 向 README 增加 evaluator/submission links 表。
- 增加 `tests/docs/finalEvidence.test.ts`，包含覆盖全部证据文档的 20 项断言。

**验证：** 完整测试 suite 通过，typecheck 通过，demo 通过，build 通过，binary 构建通过。
