# AGENT_LOG

本文记录由 Superpowers 驱动的完整项目过程。它是过程证据，不是实现笔记。

## 2026-08-01 - INIT-001 - 仓库与 Brainstorming 启动

- 触发的 skills：`superpowers:using-superpowers`、`superpowers:brainstorming`。
- 仓库状态：Git 已在 `main` 分支初始化并跟踪 `origin/main`；最新提交为 `b7ae051 first commit`。
- 人工请求：只进行仓库初始化和 brainstorming，不编写 Harness 实现代码。
- 过程动作：确认 `.git/` 已存在，因此无需执行 `git init`。
- 过程动作：将课程参考资料目录从 `Docs/reference/` 规范化为请求的 `docs/reference/`。
- 人工冻结的范围：
  - 必须实现 agent 主循环、LLM 抽象、工具分发、最小记忆、最小治理、反馈闭环和声明式配置。
  - 主要深度维度是反馈闭环：确定性传感器、失败分类、反馈再注入、重试和无进展终止。
  - 必须支持 Scripted Mock LLM，以及不访问网络、不调用真实 LLM 的确定性离线单元测试。
  - 最小工具集合：`read_file`、`write_file`、`run_command`、`run_tests`。
  - 最小治理集合：工作区路径边界、危险命令拦截、审批状态、最大轮数和命令超时。
  - 记忆仅限简单、结构化的项目笔记或 checkpoint。
  - 交付方式：CLI、轻量 WebUI、二进制构建、Docker 启动。
  - V0 非目标：MCP、Skill、多 agent、并行调度、读写锁、向量记忆、复杂 RAG、跨项目全局 registry 和完整 Agent OS。
- 范围决策：V0 设计为可交付课程项目，而不是 Agent OS。
- 范围决策：反馈闭环是主要贡献；治理、记忆、工具、LLM、配置、CLI、WebUI、二进制和 Docker 保持最小但完整。
- 观察到的人工/用户修改：课程材料已作为未跟踪文件存在于 `Docs/reference/`；README 仅有最小标题骨架。

## 待办

- 最多提出三个影响 V0 的问题，并一次只问一个。
- 提供 2–3 个最小实施方案并推荐其中一个。
- 分节展示设计并等待人工确认。
- 设计确认后创建 `SPEC.md`。
- `SPEC.md` 确认后调用 `writing-plans` 并创建 `PLAN.md`。
- 在实现前停止，进行冷启动验证。

## 2026-08-01 - BRAIN-001 - 技术栈决策

- 触发的 skill：`superpowers:brainstorming`。
- 提问：V0 是否使用 TypeScript / Node.js。
- 人工决策：接受 TypeScript / Node.js。
- 范围决策：V0 SPEC 对 CLI、轻量 WebUI、Scripted Mock LLM 测试、二进制打包和 Docker 启动统一采用 TypeScript / Node.js。
- 理由：Harness core、CLI、WebUI、配置解析、确定性测试和打包路径可统一使用一种语言。

## 2026-08-01 - BRAIN-002 - LLM Provider 边界

- 触发的 skill：`superpowers:brainstorming`。
- 人工决策：V0 的确定性基线是 `ScriptedMockLLM`。
- 范围决策：所有核心 Harness 机制、自动化测试和机制 demo 必须在无网络、无真实模型时运行。
- 范围决策：只提供实验性的 OpenAI-compatible Provider，用于证明 LLM 抽象能够连接真实风格供应商。
- 边界：真实 Provider 仅支持单轮非流式请求、固定超时和基础错误标准化。
- 真实 Provider 非目标：生产级重试、限流、流式输出和多 Provider 兼容。
- 测试决策：真实 Provider 不进入 CI 在线测试；协议转换通过 mock HTTP transport 确定性测试。

## 2026-08-01 - BRAIN-003 - 轻量 WebUI 边界

- 触发的 skill：`superpowers:brainstorming`。
- 人工决策：接受推荐的轻量 WebUI 范围。
- 范围决策：V0 WebUI 是本地观察与机制演示界面。
- 包含行为：启动或查看一次 mock Harness 运行；显示轮次轨迹、动作、工具结果、反馈分类、停止原因和待审批状态。
- WebUI 非目标：账户、项目管理、多用户协作、托管后端、在线部署管理和复杂代码编辑器。
- 理由：满足课程 WebUI 要求，同时不让主要贡献偏离确定性反馈闭环。

## 2026-08-01 - BRAIN-004 - V0 方案选择

- 触发的 skill：`superpowers:brainstorming`。
- 提供的方案：
  - 反馈闭环优先的最小模块化 Harness。
  - CLI 优先、WebUI 读取轨迹文件的 Harness。
  - WebUI 驱动的 Harness demo。
- 人工决策：选择反馈闭环优先的最小模块化 Harness。
- 人工调整：吸收 CLI-first 方案的一项特点——CLI 是主要开发与测试入口；WebUI 是同一 core API 上的轻量可视化外壳，而不只是轨迹文件阅读器。
- 范围决策：核心 Harness API 必须与 UI 无关，并由 CLI、WebUI、测试和机制 demo 复用。

## 2026-08-01 - DESIGN-001 - 架构边界获批

- 触发的 skill：`superpowers:brainstorming`。
- 设计部分：架构与模块边界。
- 人工决策：批准。
- 获批边界：TypeScript / Node.js 单仓库，核心为与 UI 无关的 `HarnessCore`；CLI、WebUI、测试和 demo 使用同一 core API。
- 获批模块：`core`、`llm`、`tools`、`governance`、`feedback`、`memory`、`config`、`trace`、`cli`、`webui`。

## 2026-08-01 - DESIGN-002 - 核心数据流与反馈获批

- 触发的 skill：`superpowers:brainstorming`。
- 设计部分：核心运行数据流与反馈闭环。
- 人工决策：批准。
- 获批流程：config -> memory/context -> LLM decision -> governance -> tool execution -> feedback classification -> context reinjection -> trace -> stop condition。
- 获批反馈重点：确定性传感器、失败分类、重试策略、无进展检测和由 `ScriptedMockLLM` 驱动的证据。

## 2026-08-01 - DESIGN-003 - 治理获批与细化

- 触发的 skill：`superpowers:brainstorming`。
- 设计部分：治理、安全和审批状态。
- 人工决策：经细化后批准。
- 人工细化：Governance 只做策略判断和状态转换，不执行工具，也不依赖 LLM。
- 范围决策：所有治理结果表示为结构化 `GovernanceDecision`，并写入 trace，作为 CLI、WebUI 和测试的单一事实来源。
- 获批治理范围：工作区路径边界、危险命令拦截、审批状态、最大轮数、命令超时、凭据安全边界和审计轨迹。

## 2026-08-01 - DESIGN-004 - 配置、记忆、接口和交付获批

- 触发的 skill：`superpowers:brainstorming`。
- 设计部分：配置、记忆、接口、WebUI、分发、CI 和 V0 范围边界。
- 人工决策：将该部分重写为确认版本后批准。
- 人工细化：使用 `harness.config.json` 作为声明式项目配置文件。
- 人工细化：记忆仅使用 JSON 本地存储，包含 `project_notes` 和 `checkpoints`，并按固定顺序注入上下文。
- 人工细化：CLI 是主要开发与测试入口，包含 `run`、`demo`、`trace`、`config validate` 和 `provider check`。
- 人工细化：WebUI 是 `HarnessCore` 上的本地轻量外壳，不包含独立业务逻辑。
- 当时的人工细化：二进制交付应优先提供目标平台可运行构建产物；该决定后来由 PLAN-002 取代，PLAN-002 要求经过测试的单文件 Windows x64 可执行程序。
- 人工细化：不使用笼统的超范围附录，而以 V0 `Scope Boundary` 明确排除 MCP、Skill、多 agent、并行调度、向量记忆、复杂 RAG、跨项目全局 registry、完整 Agent OS 和生产级真实 Provider 管理。

## 2026-08-01 - DESIGN-005 - 测试与验收获批

- 触发的 skill：`superpowers:brainstorming`。
- 设计部分：测试、验收和 SPEC 编写规则。
- 人工决策：经措辞调整后批准。
- 人工细化：验收措辞应为“Non-goals 中列出的能力不会作为 V0 验收条件”，而不是“V0 scope boundary 中列出的能力没有被偷偷实现为必需功能”。
- 范围决策：所有核心测试和机制 demo 使用 `ScriptedMockLLM`，不得访问网络或真实 LLM API。
- 下一过程步骤：编写完整 `SPEC.md`，自审歧义、开放问题和范围膨胀，再在调用 `writing-plans` 前请求人工审阅。

## 2026-08-01 - REVIEW-001 - SPEC 需要修订

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:brainstorming`。
- 人工审阅决策：不确认 `SPEC.md`；在调用 `writing-plans` 前修复阻塞问题。
- 接受的必需修订：
  - 通过 `CredentialStore` 增加真实 V0 凭据存储，包括 OS keychain adapter、环境变量回退、`.env` 开发回退、隐藏输入 set、status、update 和 clear 流程。
  - WebUI 从仅本地改为本地加临时公网 mock-only demo 部署。
  - 以 `approve <run-id>`、`reject <run-id>`、`approvePendingAction()` 和 `rejectPendingAction()` 闭合最小审批循环。
  - 从 `GovernanceDecision` 移除 `timeout` 和预算结果；命令超时属于 `ToolResult` 与 feedback，运行预算属于 `RunStopReason`。
  - 明确完成语义：测试通过只是反馈；只有后续显式 `done` 才完成运行。
  - 强化 `ScriptedMockLLM` 输入断言，证明返回修正动作前反馈已在上下文中。
  - 增加非功能需求、完整技术选型、Open Design WebUI 指导和双 CI 要求。
- 接受的其他细化：
  - 非目标验收边界使用英文措辞。
  - 将 `LLMProvider interface` tests 改名为 `LLMProvider contract tests`。
  - 动态 severity escalation 改为固定 severity mapping。
  - fingerprint 排除不稳定字段。
  - trace 存储前脱敏 `AgentDecision.raw`。
  - memory、trace 和 pending approval state 存放在受保护的 `.harness/` 下。
  - 阻止 agent 请求写入 `.harness/`。
  - 扩展 README 最终要求。

## 2026-08-01 - REVIEW-002 - SPEC 修订已应用

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:brainstorming`。
- 修订文件：`SPEC.md`、`README.md`、`SPEC_PROCESS.md`、`AGENT_LOG.md`。
- 自审结果：修订后的 `SPEC.md` 已覆盖凭据存储、mock-only 公网 WebUI 部署、可恢复审批流程、超时职责拆分、显式完成语义、带输入断言的 `ScriptedMockLLM`、非功能需求、技术选型、Open Design 指导和双 CI。
- 自审结果：未创建 Harness 实现文件。
- 过程状态：等待人工审阅修订后的 `SPEC.md`；SPEC 确认前不调用 `writing-plans`。

## 2026-08-01 - REVIEW-003 - SPEC 最后三项小修

- 触发的 skill：`superpowers:receiving-code-review`。
- 人工审阅决策：正式确认 SPEC 前修订三个剩余问题。
- 应用的修订：
  - `invalid_action` 仅为反馈，不再是 `RunStopReason`；重复非法动作通过 retry/no-progress 策略终止。
  - 真实 Provider 首次运行时，交互式 CLI 提供隐藏凭据输入；非交互模式在 LLM 调用前失败，并输出不含 secret 的安全设置命令。
  - 公网 mock-only WebUI 只暴露预定义 mock 场景，使用隔离的一次性工作区，不注册真实 Provider 或用户可达的出网路径，命令受显式 allowlist 限制，并拒绝任意 mock script、项目路径、命令或上传仓库。
  - 打包措辞将工具选择留给 `PLAN.md`，同时固定 SPEC 层面的 Windows x64 可运行产物要求。

## 2026-08-01 - PLAN-001 - 生成 PLAN

- 触发的 skill：`superpowers:writing-plans`。
- 人工决策：批准修订后的 `SPEC.md`。
- 过程动作：创建仓库根目录 `PLAN.md`，作为课程要求的实施计划。
- 计划范围：仅文档；未创建 Harness 实现文件。
- 计划结构：16 个 TDD 任务，覆盖 tooling、config、trace、LLM Provider、credentials、governance、tools、feedback、memory、core loop、CLI、WebUI、packaging、CI、acceptance tests、delivery docs 和 cold-start gate。
- 下一门禁：SPEC 和 PLAN 后停止；等待冷启动验证后再实现。

## 2026-08-01 - PLAN-002 - SPEC/PLAN 一致性修订

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:writing-plans`。
- 人工审阅决策：补充少量 SPEC 遗漏，并重写会鼓励空壳实现的 PLAN 条目。
- SPEC 决策：
  - `testCommand` 和 `outputLimits` 是显式配置字段。
  - `run_tests` 是显式 agent 工具动作，只执行 `config.testCommand`，不能由 agent 参数改指其他命令。
  - V0 主要分发是经过测试的单文件 Windows x64 可执行程序。
  - Docker 是从源码构建的附加 Linux x64 runtime 与 Render 公网 mock-only WebUI 路径，不是主要产物。
  - public-demo 网络安全表达为可由代码测试的约束：不注册真实 Provider，不存在用户可达的出网路径。
  - `RunResult` 是 Core、CLI、WebUI 和测试共享的正式数据模型。
  - `REFLECTION.md`、最终 CI PASS 证据、公网 WebUI URL 和第三方依赖/许可证文档属于最终交付验收项。
- PLAN 决策：
  - 冷启动验证是实现前门禁，而不是后期实现任务。
  - PLAN 任务重组为 13 个机制导向任务。
  - CLI、demo、WebUI、Docker 和 CI 必须通过真实共享 core 行为测试，而不是固定 dummy string。
- 观察到的人工/用户修改：人工 reviewer 提供了 SPEC 修正和 PLAN 重写约束。
- 计划范围：仅文档；未创建 Harness 实现文件。

## 2026-08-01 - PLAN-003 - 契约与冷启动准备度修订

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:writing-plans`。
- 人工审阅决策：SPEC 完成四项小修后条件通过；在修正契约和任务粒度前，PLAN 尚不适合冷启动。
- SPEC 决策：
  - 保留嵌套 `AgentDecision`，增加显式 `LlmOutput -> parseAgentResponse -> AgentDecision` 流程。
  - 定义 `RunResult.status` 值及其与 `RunStopReason` 的映射。
  - 增加用于跨进程审批恢复的 `PendingRunSnapshot`。
  - WebUI 从纯观察改为以观察为主、带最小 approve/reject 控件。
- PLAN 决策：
  - `ScriptedMockLLM` 返回原始 `LlmOutput`，不绕过 parser。
  - parser 将未知工具、禁用工具和工具参数 schema 失败归一化为 `invalid_action`。
  - `run_tests` 使用严格空参数；额外 `command` 变成 `invalid_action`。
  - 明确定义 Core 依赖接口，包括 `TraceStore.read` 和 `RunSnapshotStore`。
  - 冷启动使用依赖就绪的早期任务，推荐 Task 1 与 Task 2。
  - 明确 worktree/PR 映射和任务依赖。
  - 交付任务拆分为 Provider、credentials、CLI、Fastify API、React WebUI、binary、Docker/Render 和 CI/final delivery gate。
  - 单文件 binary 验证包含 keytar/native addon 风险检查。
- 计划范围：仅文档；未创建 Harness 实现文件。

## 2026-08-01 - PLAN-004 - 冻结前准备修复

- 触发的 skill：`superpowers:receiving-code-review`。
- 人工审阅决策：PLAN 架构与任务拆分通过；冷启动前修复三个确定性问题。
- 应用修复：
  - Tasks 8–9 移到 `feature/integration`；`feature/governance` 与 `feature/feedback` 合并后，从最新 `main` 启动 integration。
  - 为之前引用但未定义的 Core Interface 类型增加最小定义，包括 `ContextMessage`、`HarnessConfig`、`ApprovalRequest`、`RunState`、`FeedbackInput`、`FeedbackResult`、`NoProgressDecision`、`RetryState`、`MemoryCheckpoint` 和 `TraceEntry`。
  - `PendingRunSnapshot` 改为必需 `elapsedMs`，移除含糊的 `startedAt` 备选项。
  - Task 5 RED/GREEN 命令加入 `tests/approvals/runSnapshotStore.test.ts`。
  - 新路径 canonicalization 改为拼接完整未解析后缀。
  - WebUI 测试选择 React Testing Library + `jsdom`。
  - 增加最终证据提交，并规定公网部署检查通过前不得完成 Task 17。
- 计划范围：仅文档；未创建 Harness 实现文件。

## 2026-08-03 - COLDSTART-001 - Task 1/2 冷启动审查

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:writing-plans`。
- 人工审阅决策：冷启动验证完成，但实现提交仅作为过程证据，不接受合并。
- 证据分支：`cold-start/claude-task1-2`。
- 证据提交：Task 1 `c92792d`；Task 2 `fd20b29`；base `41cc012`。
- 分支处置：保留为冷启动证据；不合并、不 cherry-pick 到正式实现。
- 记录的发现：
  - Task 1 类型测试未可靠测试 production types，且 tests 不在 `tsc` typecheck 范围内。
  - Task 1 为后续任务生成了 runtime stub。
  - Task 2 缺少 `memory`/`trace` 默认值，并暴露 `.harness` 路径歧义。
  - 原始 secret 和未知字段策略需要精确定义。
  - Task 2 路径标准化措辞需要区分 lexical config normalization 与 governance canonicalization。
- 文档动作：
  - 修订 `SPEC.md` 与 `PLAN.md`，消除已发现歧义。
  - 在 `SPEC_PROCESS.md` 记录详细发现及修订前后差异。
- 过程状态：正式实现从修订后的 `main` 开始前，等待人工确认。

## 2026-08-03 - COLDSTART-002 - 门禁确认

- 人工确认：冷启动发现和 `48a0a30` 修订已审阅。
- 其他细化：
  - 记录冷启动 agent 本应在 `.harness` 歧义处暂停，但实际修改测试后继续。
  - 按可能责任分类：规约缺陷、agent 执行缺陷或共同责任。
  - 以标准化后的精确 key 名定义敏感 key 匹配。
  - 在 `PLAN.md` 标注 `parseAgentResponse` 与 `HarnessCore` 的归属任务。
- 冷启动分支处置：`cold-start/claude-task1-2` 仅保留为证据；不合并、不 cherry-pick。
- SPEC/PLAN 状态：批准进入正式实现。
- Pre-Implementation Gate：关闭。
- 正式实现必须从 `main` 的 `48a0a30` 或后续纯文档 descendant 开始。

## 2026-08-03 - FORMAL-001 - Task 1 脚手架与共享类型

- 触发的 skills：`superpowers:using-superpowers`、`superpowers:using-git-worktrees`、`superpowers:subagent-driven-development`、`superpowers:test-driven-development`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`。
- 正式基线：`main` descendant `ed3990ded6ce7be1bc90433c1e79a2caef2d5d40`。
- Worktree：`.worktrees/feature-core-loop`，分支 `feature/core-loop`。
- 范围：仅 Task 1，包括 TypeScript/Node 脚手架、lockfile、strict TypeScript、Vitest、共享类型/接口声明和类型契约测试。
- 新 implementer subagent：`Lagrange`（`019fc73f-a3f8-7ec3-8a83-14876a63127c`）。
- 实现者暂停/阻塞：依赖安装超时；subagent 停止并报告，没有自行替换依赖。
- Controller 继续：经明确网络/沙箱权限批准重试依赖安装，生成 `package-lock.json` 并完成 Task 1。
- TDD 证据：
  - 初始 RED：脚手架不存在时，`npm test -- tests/types/types.test.ts` 失败。
  - 类型契约 RED：临时将 `invalid_action` 加入 `RunStopReason` 后，`tsc` 因未使用的 `@ts-expect-error` 失败。
  - 最终 GREEN：`npm.cmd ci`、`npm.cmd run typecheck`、`npm.cmd test -- tests/types/types.test.ts`、`npm.cmd run ci:offline` 均 exit 0。
- 代码审查：
  - 首位 reviewer：`Copernicus`（`019fc750-89b5-79e1-8645-f34dee3b9aca`）发现两个 Important：React dependency 位置和 Vitest web/server 环境路由。
  - 修复：将 `react`、`react-dom` 移到 `devDependencies`；收窄 jsdom 测试 glob，使 server tests 保持 Node project。
  - 复审 reviewer：`Helmholtz`（`019fc753-d7f5-73e2-add4-6433187d2164`）报告无 Critical、Important 或 Minor。
- Task 1 代码提交：`7fb9eb996021e0d3ad416daf12f67f574a95bcdc`（`chore: scaffold harness project`）。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- Task 1 期间观察到的人工/用户修改：无。

## 2026-08-03 - FORMAL-002 - Task 2 Config Loader

- 触发的 skills：`superpowers:subagent-driven-development`、`superpowers:test-driven-development`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`，以及审查修复时按需使用 `superpowers:systematic-debugging`。
- 正式基线：`feature/core-loop` descendant `25d4e724e571cc8e5179b4d6b5f9bf3d5e9c9841`。
- 范围：仅 Task 2，包括 Zod config schema、`loadConfig`、配置拥有路径标准化、省略 memory/trace 的默认值、output limits、原始敏感 key 拒绝、strict object policy 和示例配置。
- 新 implementer subagent：`Nash`（`019fc757-d485-77b0-b94f-53be7148096a`）。
- 实现者暂停/阻塞：subagent 完成实现与验证，但因响应窗口结束，在报告/提交前停在 staged 状态。
- Controller 继续：检查 staged diff，重跑验证，强化 nested strict object 与 sensitive-key edge case 测试，撰写报告并提交。
- TDD 证据：
  - 初始 RED：config loader 文件不存在时，`npm.cmd test -- tests/config/config.test.ts` 失败。
  - 最终 GREEN：`npm.cmd test -- tests/config/config.test.ts`、`npm.cmd run typecheck`、`npm.cmd run ci:offline` 均 exit 0。
- 代码审查：
  - 首位 reviewer：`Tesla`（`019fc75e-2971-7aa1-b038-a755ab5eb3a8`）发现一个 Important：尚未覆盖 `openai_compatible` strictness、数组中的递归 sensitive-key 扫描，以及精确 `token`/`secret`/`password` 匹配。
  - 修复：增加 table-driven 覆盖，测试 `openai_compatible` 未知字段、数组中的敏感 key、所有标准化精确敏感 key，同时保留 `tokenLimit` 子串不匹配断言。
  - 复审 reviewer：`Herschel`（`019fc760-a65d-7af2-b545-87b27bafa941`）报告无 Critical、Important 或 Minor。
- Task 2 代码提交：`def876b37cee1392ae256390f8588606594aa7cc`（`feat: add validated harness config`）。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- Task 2 期间观察到的人工/用户修改：无。

## 2026-08-03 - FORMAL-003 - Task 3 LLM 契约

- 触发的 skills：`superpowers:subagent-driven-development`、`superpowers:test-driven-development`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`，以及审查修复循环中的 `superpowers:systematic-debugging`。
- 正式基线：`feature/core-loop` descendant `8b00fb6ba82b86c4da6d5b2c2dc812f49cbcc74a`。
- 范围：仅 Task 3，包括 `LLMProvider` 模块位置、`parseAgentResponse`、strict action schema、invalid-action 标准化、`ScriptedMockLLM` 和 mock 输入断言。
- 新 implementer subagent：`Fermat`（`019fc763-acd9-7441-8d01-f8fd9faa09a9`）。
- TDD 证据：
  - 初始 RED：LLM parser/mock 模块不存在时，`npm.cmd test -- tests/llm` 失败。
  - 最终 GREEN：`npm.cmd test -- tests/llm`、`npm.cmd run typecheck`、`npm.cmd run ci:offline` 均 exit 0。
- 代码审查：
  - 首位 reviewer：`Leibniz`（`019fc76b-9e9f-7f61-b912-c1b1bdca4f00`）无 Critical/Important，发现一个 Minor：`feedbackClassification` 可能被无关自然语言满足。
  - 修复：增加 negative mock test，并要求 `feedbackClassification` 匹配 JSON `classification` 或显式 `classification=<value>`。
  - 复审 reviewer：`Hilbert`（`019fc76e-cd70-71a0-8e3e-6d0bdf955ae3`）报告无 Critical、Important 或 Minor。
- Task 3 代码提交：`2b7ea07027eb32eda41b09d9ab9e4e0e9ae52190`（`feat: add deterministic llm contracts`）。
- 契约边界：`ScriptedMockLLM.next()` 返回原始 `LlmOutput`，不调用或绕过 `parseAgentResponse`。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- Task 3 期间观察到的人工/用户修改：无。

## 2026-08-03 - FORMAL-004 - Task 4 Tool Registry 与核心工具

- 触发的 skills：`superpowers:subagent-driven-development`、`superpowers:test-driven-development`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`，以及审查修复根因分析中的 `superpowers:systematic-debugging`。
- 正式基线：`feature/core-loop` descendant `6512447e54f798df25bd4562aa0e6cb77e998454`。
- 范围：仅 Task 4，包括 `ToolRegistry`、`read_file`、`write_file`、`run_command`、`run_tests`、parser 层工具校验测试、输出截断、命令超时归一化和工具结果归一化。
- 新 implementer subagent：`Maxwell`（`019fc771-5a96-7200-a46c-5055dc41776e`）。
- TDD 证据：
  - 初始 RED：工具模块不存在时，`npm.cmd test -- tests/tools/tools.test.ts` 失败。
  - 审查修复 RED：maxBuffer/非数字 exec error 测试初始失败，因为结果被错误报告为 success。
  - 审查修复 RED：lexical workspace escape 测试初始失败，因为 `write_file` 可写入 `../outside`。
  - 审查修复 RED：self-SIGTERM 测试暴露 timeout classification 与 child signal state 耦合。
  - 最终 GREEN：`npm.cmd test -- tests/tools/tools.test.ts`、`npm.cmd run typecheck`、`npm.cmd run ci:offline` 均 exit 0。
- 代码审查：
  - 首位 reviewer：`Volta`（`019fc778-9dff-7f01-9d44-0391acd42210`）发现一个 Important：非数字 `exec` error 被报告为 success。
  - 第二位 reviewer：`Mill`（`019fc77c-34b3-7810-8457-cb2da8f6b4c3`）确认修复并发现一个 Important：文件工具缺少 lexical workspace containment。
  - 第三位 reviewer：`Laplace`（`019fc7b5-5337-7d03-864a-35e14d86b0b4`）确认修复并发现一个 Important：外部/self SIGTERM 可能被误判为 Harness timeout。
  - 最终 reviewer：`Mencius`（`019fc7b9-8186-7c81-a0cb-2ab7877a21b0`）报告无 Critical、Important 或 Minor。
- 应用修复：
  - 非数字进程错误返回 `status: failure` 与 `exitCode: null`。
  - 文件工具为 `read_file`、`write_file` 增加最小 lexical workspace containment，不提前实现 Task 5 symlink governance。
  - Timeout 分类只依赖 Harness 拥有的 `timedOut` 标记，不单独依赖 child `SIGTERM`/`killed` 状态。
  - 对 child-process error 后的 Windows 临时目录清理增加有界重试。
- Task 4 代码提交：`bee1a72c87986e071a31fb15ddd44161426b69c1`（`feat: add tool registry and core tools`）。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- Task 4 期间观察到的人工/用户修改：无。

## 2026-08-03 - REVIEWFIX-001 - Core Loop 分支外部审查修复

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:test-driven-development`、`superpowers:systematic-debugging`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`。
- 人工决策：第一次 finishing 提示后先保留 `feature/core-loop`，在 push/PR 前修复三个外部 Important finding。
- 范围：仅在 `feature/core-loop` 进行 review-fix；修复循环期间不合并、不创建 PR。
- 修复的 Important finding：
  - `truncateText` 现在使 `[TRUNCATED]` 计入 stdout、stderr 和文件内容摘要的配置总长度。
  - `ToolRegistry` 在调用 handler 前校验 strict `call_tool` action 结构；parser 与 registry 复用共享 strict action schema。
  - POSIX 命令 timeout 使用 detached process group，并在 Harness timeout 时终止整个 group；Windows 保留 `taskkill /t /f`。
- 额外请求评估：Task 2 symlink workspace 行为已测试并修复。Config loader 从真实 config 文件目录解析显式 runtime path，使 canonical workspace 与显式路径使用同一坐标系。
- TDD 证据：
  - 新 Task 4 测试初始因 malformed `call_tool` dispatch 和总长度截断失败。
  - 新 config symlink regression 初始失败，因为显式 runtime path 从 symlink config path 解析，而 `workspaceRoot` 已 canonicalize。
  - 观察失败后才实施修复。
- 验证：
  - `npm.cmd test -- tests/tools/tools.test.ts`：exit 0，15 passed，Windows 上 1 个 POSIX-only test skipped。
  - `npm.cmd test -- tests/config/config.test.ts`：exit 0，10 passed。
  - `npm.cmd run typecheck`：exit 0。
  - `npm.cmd run ci:offline`：exit 0，38 passed，Windows 上 1 个 POSIX-only test skipped。
- Scoped reviewer：`Anscombe`（`019fc7d2-f143-7973-a7e7-450ff32206e1`）报告无 Critical 或 Important，并认为 patch 可提交/推送。
- 保留的 Minor reviewer note：若无法创建 symlink，symlink tests 会提前返回；为可移植性接受该行为。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- 观察到的人工/用户修改：外部审查 finding 由人工提供；未观察到人工直接编辑文件。

## 2026-08-03 - INTEGRATION-001 - 合并 PR #1 并启动 Governance Worktree

- 触发的 skills：`superpowers:finishing-a-development-branch`、`superpowers:using-git-worktrees`、`superpowers:subagent-driven-development`、`superpowers:test-driven-development`、`superpowers:verification-before-completion`。
- 人工指令：开始 Task 5 前合并 PR #1；不要继续在 `feature/core-loop` 上工作。
- PR #1 转换：标记 ready for review，随后使用 GitHub `merge` 方法合并，以保留 task commit SHA。
- PR #1 merge commit：`9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`。
- 本地 `main`：fast-forward 到 `origin/main` 的 `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`。
- 合并后本地 `main` 验证：安装依赖 `npm.cmd ci` 后，`npm.cmd run ci:offline` exit 0，38 passed、1 skipped。
- 清理：删除本地 `.worktrees/feature-core-loop`，prune worktree metadata，并删除本地分支 `feature/core-loop`。
- 远端分支说明：保留 `origin/feature/core-loop`；删除远端分支属于另一个显式远程操作。
- 新正式 worktree：`.worktrees/feature-governance`，分支 `feature/governance`，从已合并 `main` 的 `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7` 创建。
- Governance 基线验证：Task 5 实现前，`npm.cmd ci`、`npm.cmd run ci:offline` exit 0，38 passed、1 skipped。

## 2026-08-03 - FORMAL-005 - Task 5 Governance 与审批状态

- 正式基线：已合并的 `main`，SHA `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`。
- Worktree：`.worktrees/feature-governance`，分支 `feature/governance`。
- 范围：仅 Task 5，包括工作区边界治理、受保护 `.harness/` 写入拒绝、危险命令分类、审批持久化和 pending run snapshot 持久化。
- 新 implementer subagent：`Harvey`（`019fc7fa-16f6-7062-bcdb-d1d28f8f2d7d`）。
- TDD 证据：
  - 初始 RED：governance/approval 模块不存在时，`npm.cmd test -- tests/governance/governance.test.ts tests/approvals/runSnapshotStore.test.ts` 失败。
  - 审查修复 RED：`rm -rf ../outside`、`rm -rf ./inside /tmp/outside`、裸 `env`、裸 `printenv` 的新回归测试初始失败，因为命令被允许。
  - 最终 GREEN：focused tests、`npm.cmd run typecheck`、`npm.cmd run ci:offline` 均 exit 0。
- 代码审查：
  - Task reviewer：`Sartre`（`019fc7ff-6834-75f2-8b4b-d4e9f6079fdf`）发现两个 Important：相对工作区外递归删除和多目标外部递归删除可绕过分类器。
  - 同时修复安全相关 Minor：裸 `env`、`printenv` 被拒绝，因为可能暴露含凭据的进程环境。
  - `Sartre` scoped re-review 确认全部 finding 已处理，无新 Critical/Important。
- Task 5 代码提交：`98ed65dc52827fa75fc0e26d00d459e22990dfc7`（`feat: add governance and approval state`）。
- Task 5 审查修复提交：`563cc1c316f6a2cfcd109686376fb4590f5b6a55`（`fix: tighten dangerous command governance`）。
- 验证：
  - focused governance/snapshot tests：exit 0，16 passed。
  - `npm.cmd run typecheck`：exit 0。
  - `git diff --check`：exit 0。
  - `npm.cmd run ci:offline`：exit 0，54 passed、1 skipped。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- Task 5 期间观察到的人工/用户修改：无。

## 2026-08-03 - REVIEWFIX-002 - Governance 分支外部审查修复

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:test-driven-development`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`。
- 人工决策：保留 `feature/governance`，PR 前修复外部 Important finding。
- 范围：只在 `feature/governance` 做 review-fix；修复循环期间未创建 PR。
- 修复的 Important finding：
  - 正确解析并拒绝位于工作区外的带引号递归删除目标，如 `rm -rf "../outside dir"`、`rm -rf '/tmp/outside dir'`。
  - 无法解析的递归删除参数 fail closed。
  - 覆盖 Windows x64 形式：`Remove-Item -Recurse`、`Remove-Item -Path ... -Recurse`、`rmdir /s /q`、`rd /s /q`。
  - 审批策略使用 token-sequence 命令匹配；空白等价的 `git push` 匹配，而 `echo "git push"` 等引号文本不触发审批。
  - 跨 POSIX、PowerShell 和 CMD 拒绝 `OPENAI_API_KEY`、`GITHUB_TOKEN`、`NPM_TOKEN` 等 Provider 前缀凭据输出引用。
- Review-fix TDD 证据：
  - 初始 RED：`npm.cmd test -- tests/governance/governance.test.ts` 出现 14 个新增 review case failure。
  - Scoped-review RED：`rmdir /s /q .\inside` 初始失败，因为 `/s`、`/q` 被视为删除目标。
  - 最终 GREEN：所有请求的验证命令 exit 0。
- Scoped reviewer：`Faraday`（`019fc81e-9a9f-7b03-8529-e79731ae14d5`）。
  - 首轮确认四个外部 finding 已处理，并发现一个 CMD 选项处理的 Important false positive。
  - 第二轮确认 CMD 选项修复，无新 Critical/Important。
- 外部分支 review-fix 提交：`1a999e67dbc0f859f53472b4c6af3d75c69215d5`（`fix: address governance branch review findings`）。
- 验证：
  - governance tests：exit 0，29 passed。
  - snapshot tests：exit 0，3 passed。
  - typecheck：exit 0。
  - ci:offline：exit 0，70 passed、1 skipped。
  - `git diff --check`：exit 0，仅有 CRLF warning。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- 观察到的人工/用户修改：外部 finding 由人工提供；未观察到人工直接编辑文件。

## 2026-08-03 - FORMAL-006 - Feedback Worktree 启动与 Task 6 Memory/Trace

- 触发的 skills：`superpowers:using-git-worktrees`、`superpowers:subagent-driven-development`、`superpowers:test-driven-development`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`。
- 人工指令：暂不合并 PR #2；从当前正式 `main` 基线 `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7` 独立创建 `feature/feedback`。
- Worktree：`.worktrees/feature-feedback`，分支 `feature/feedback`。
- 分支基线：`9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`；未复制、cherry-pick 或引用 `feature/governance` 代码。
- 基线验证：`npm.cmd ci`、`npm.cmd run ci:offline` exit 0，38 passed、1 skipped。
- 范围：仅 Task 6，包括 JSON memory store、增量 trace persistence 和 trace redaction。
- 新 implementer subagent：`Noether`（`019fc836-c0ac-7e10-bca8-6cf4d59fe83d`）。
- TDD 证据：
  - 初始 RED：memory/trace 模块不存在时，`npm.cmd test -- tests/memory tests/trace` 失败。
  - 审查修复 RED：并发 trace append 丢失条目，且 traversal 形式 trace run id 被接受。
  - 最终 GREEN：focused tests、typecheck、ci:offline 均 exit 0。
- 代码审查：
  - Task reviewer：`Galileo`（`019fc83b-fe07-7973-8b92-2070446f8a1a`）发现两个 Important：未同步的 trace append read-modify-write 和不安全的 trace `runId` 路径构造。
  - 修复：按 run 串行化 trace append，并在读写前拒绝非法 trace run id。
  - `Galileo` scoped re-review 确认两项修复，无新 Critical/Important。
- Task 6 代码提交：`eb8bf033db9ffb993c137818e196c14c74e193f0`（`feat: add memory and trace stores`）。
- Task 6 审查修复提交：`c2f0615569371b260b6907430e658dc07c0af300`（`fix: harden trace persistence`）。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- Task 6 期间观察到的人工/用户修改：无。

## 2026-08-03 - FORMAL-007 - Task 7 确定性反馈

- 范围：仅 Task 7，包括 process sensor report、feedback classification、fingerprinting、retry policy 和 no-progress detection。
- 新 implementer subagent：`Popper`（`019fc842-6799-7881-a23e-17f0e365cf68`）。
- 实现者暂停/阻塞：Task 7 brief 引用 SPEC §9.6 固定 severity mapping，`Popper` 以 `NEEDS_CONTEXT` 暂停；Controller 提供映射后恢复任务。
- TDD 证据：
  - 初始 RED：feedback 模块不存在时，`npm.cmd test -- tests/feedback/feedback.test.ts` 失败。
  - 审查修复 RED：timestamp-like text 仍进入 fingerprint，Jest failed-test 提取重复统计 suite header 与 bullet failure，省略 `exitCode` 时摘要出现 `undefined`。
  - 最终分支审查 RED：`invalid_action` 返回 `stop`、fingerprint 丢失 invalid-action reason、压缩了有意义空白、并发 memory checkpoint append 丢数据。
  - 最终 GREEN：focused feedback tests、focused memory/trace tests、typecheck、ci:offline 均 exit 0。
- 代码审查：
  - Task reviewer：`Feynman`（`019fc849-c53f-7c10-9048-1daa2d96cd3b`）在 fingerprint stability、Jest failed-test extraction、缺省 exit-code summary 中发现两个 Important 和一个 Minor。
  - `Feynman` scoped re-review 确认 Task 7 finding 全部处理，无新 Critical/Important。
  - 最终分支 reviewer：`Carver`（`019fc852-f761-76d1-84ac-de5ac6a2e506`）发现三个 Important：`invalid_action` 立即停止、fingerprint 过度标准化有意义差异、memory checkpoint append 未同步。
  - 最终修复 subagent：`Mendel`（`019fc85a-a4c2-7822-baef-03592fd1055a`）一次修复所有最终 finding。
  - 最终 scoped re-reviewer：`Kierkegaard`（`019fc85e-ff3e-7030-a625-2a5b3cb09612`）确认全部处理，无新 Critical/Important。
- Task 7 代码提交：`d7dfed052032dc183b06205f413f96d567c8bedd`（`feat: add deterministic feedback loop`）。
- Task 7 审查修复提交：`e1b286c934915e601c2b87fa75222d90ff54e913`（`fix: stabilize feedback fingerprints`）。
- Feedback 分支最终审查修复提交：`c68d4ec4e4c14b1ecb406c4b74add720fa42f55f`（`fix: address feedback branch review findings`）。
- 验证：memory/trace tests、feedback tests、typecheck、`git diff --check` 均 exit 0；最终 `ci:offline` exit 0，67 passed、1 skipped。
- 剩余说明：memory checkpoint 串行化以 `JsonMemoryStore` 实例为边界。跨进程 locking 不属于 V0，因为并行调度与读写锁是非目标。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- Task 7 期间观察到的人工/用户修改：无。

## 2026-08-04 - INTEGRATION-002 - 合并 PR #2 并同步 Feedback 分支

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`。
- 人工指令：以 GitHub `merge` 方法合并 PR #2，然后只通过普通 merge 将 `feature/feedback` 与更新后的 `main` 同步。
- PR #2 预期 head：`a90bf68f4408925f7dc2c34528994d92062593a3`。
- PR #2 在 `main` 的 merge commit：`813278fd2334d71e9458d518f0656996981849d7`。
- 本地 `main` fast-forward 到 `origin/main` 的该 SHA。
- 合并后验证：`npm.cmd run ci:offline` exit 0，70 passed、1 skipped；`git status --short` 为空。
- Feedback sync：使用 `git merge --no-ff origin/main` 将 `origin/main` 合入 `feature/feedback`。
- 冲突范围：只对 `PLAN.md`、`AGENT_LOG.md` 做语义文档合并；未 rebase、cherry-pick、复制 governance 文件或整文件 checkout 解决冲突。
- 顺序说明：Task 5 governance 与 Tasks 6–7 feedback 从同一 PR #1 基线独立开发；此同步在 PR #3 integration 前保留两条证据流。
- 观察到的人工/用户修改：人工明确授权 merge-from-main 冲突解决，并要求后续 PR #3 使用新的 feedback head SHA。

## 2026-08-04 - INTEGRATION-003 - 合并 PR #3 与 Task 8 HarnessCore

- 触发的 skills：`superpowers:using-git-worktrees`、`superpowers:subagent-driven-development`、`superpowers:test-driven-development`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`。
- PR #3：以 GitHub `merge` 方法将 `feature/feedback` 合入 `main`。
- 合并时预期 head：`c7bfa27bf73b2e05080bd6dc81fc20786a622076`。
- merge commit：`7bcd2848c0d8a4e0ae2db4abd1f366589f71baba`。
- PR #2/#3 后集成 `main` 验证：ci:offline exit 0（99 passed、1 skipped）；typecheck、diff check exit 0；status 为空。
- 清理：删除本地 `feature/feedback` worktree，prune metadata，删除本地 `feature/feedback`、`feature/governance` 分支。
- 清理残留：Windows 报告目录被占用，worktree metadata 删除后 `.worktrees/feature-governance` 仍留在磁盘；远端分支有意保留。
- 新正式 worktree：`.worktrees/feature-integration`，分支 `feature/integration`，从该 merge commit 创建。
- Integration 基线验证：`npm.cmd ci` exit 0，只有一个 dependency deprecation warning；ci:offline exit 0，99 passed、1 skipped。
- 范围：仅 Task 8，包括 `HarnessCore` orchestration、确定性 context、feedback reinjection、run guard、可恢复审批、拒绝、fatal trace 和 `RunResult`。
- 新 implementer subagent：`Curie`（`019fca6b-cd04-7b91-b953-4876f80abafa`）。
- TDD：初始 core 文件不存在时 RED；终止 feedback 未经过 `FeedbackEngine`、非完成结果缺 `finalMessage`、预算/retry 断言未满足时审查修复 RED；最终 focused/full suite、typecheck、diff check GREEN。
- 代码审查：`Zeno`（`019fca74-d95e-7180-8200-4c37d091db83`）发现两个 Important：terminal feedback 在 core 内构造、非 completed `RunResult.finalMessage` 缺失；另有 retry-state 恢复、elapsed budget 连续和 wall-clock guard 的 Minor/spec coverage gap。
- 修复：`FeedbackInput` 支持 terminal event，terminal feedback 集中到 classifier/fingerprint，`finalMessage` 必需为 `string | undefined`，增加 deterministic fake-clock coverage。
- `Zeno` scoped re-review 确认全部处理，无新 Critical/Important。
- Task 8 提交：`728ea216b64d5ba317caa7ce338862991bfc3b83`；修复提交：`5ea4415d55c0769b8088fc3bb87ed17bfbdd0656`。
- 验证：core+feedback 30 passed；typecheck 通过；完整 tests 110 passed、1 skipped；diff check 通过。
- 冷启动边界：未使用冷启动分支/提交、cherry-pick、复制文件或引用冷启动实现代码。
- 观察到的人工/用户修改：人工授权 PR #3 merge-from-main 冲突解决并指定新 head SHA；未观察到直接编辑。

## 2026-08-04 - INTEGRATION-004 - Task 9 确定性机制 Demo

- 范围：仅 Task 9，包括 guardrail blocking、feedback-driven correction、no-progress termination、approval resume/reject 的离线机制 demo。
- 新 implementer subagent：`Meitner`（`019fca81-2810-7e31-a972-28c066180825`）。
- TDD：`src/demos/scenarios.ts` 不存在时 RED；外部 CWD regression 因脚本从 `process.cwd()` 解析而 RED；最终 focused/full tests、typecheck、diff check GREEN。
- Task reviewer：`Planck`（`019fca8e-70c6-7db0-b65c-54b6791d7c06`）发现一个 Important：仓库根目录外调用 `runDemoScenario(name)` 时失败。
- 修复：从 `import.meta.url` 的模块目录向上查找预定义脚本，并增加 external-CWD acceptance regression。
- `Planck` scoped re-review 确认修复，无新 Critical/Important。
- Task 9 提交：`e53ca8e4dd894d41c2baac50a2ff95defef5de81`；修复提交：`6db286c0645a8981f61af542251867be5a4c5b40`。
- 验证：acceptance 6 passed；typecheck 通过；完整 tests 116 passed、1 skipped；diff check 通过。
- 冷启动边界和人工修改：未使用冷启动实现；无人工直接修改。

## 2026-08-04 - INTEGRATION-005 - 最终分支审查修复

- 最终 reviewer：`Arendt`（`019fca99-14cb-7ba3-956c-dbf922e7735c`）发现三个 Important：
  - 跨进程审批恢复从同一完整脚本重启时未保留 `ScriptedMockLLM` cursor state。
  - approval snapshot 处理可能重复执行 pending action，并可能删除后续审批的 replacement snapshot。
  - 重复 governance denial 忽略 no-progress stop decision。
- 最终修复 implementer：`Beauvoir`（`019fcaa1-d44f-7590-9ff8-73466351b2c2`）。
- 首次修复提交：`8ac71bcf01dbafd0c0104d412f74c3b626081412`。
- 首次验证：focused 22 passed；typecheck；ci:offline 121 passed、1 skipped；diff check 全部通过。
- Scoped reviewer：`Heisenberg`（`019fcaac-d89f-7ca3-9c7e-e5c4c96d6750`）确认原三项处理，接受 claim 后硬崩溃作为 V0 at-most-once 权衡，并发现一个新 Important：stale approval retry 可在同一 `runId` 下执行后续 pending action。
- 定向修复提交：`73a1f16213a223b3a4b1507082d9a198e08effe0`。
- 定向验证：core/snapshot 20 passed；typecheck；ci:offline 124 passed、1 skipped；diff check 通过。
- `Heisenberg` 最终复审确认 stale-approval P1 已处理，无新 Critical/Important。
- 剩余说明：取得 exclusive claim 后的硬进程终止不自动恢复。consume 前 snapshot 和 pending approval 保留，但 stale claim 可能需 operator 清理；consume 后、dispatch 前或期间不 replay，以保持 at-most-once。
- 冷启动边界和人工修改：未使用冷启动实现；finding 由 subagent 提供，无人工直接编辑。

## 2026-08-04 - REVIEWFIX-004 - PR #4 外部审查修复

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:test-driven-development`、`superpowers:requesting-code-review`、`superpowers:verification-before-completion`。
- 人工指令：PR #4 保持 open，在 `feature/integration` 修复外部 Important；不合并、不开始 Tasks 10–17。
- 修复前预期 head：`ccf9af6a490a9045b743fa1421408a745ef56256`。
- 修复内容：独立顺序 run 重置 retry/no-progress，审批恢复恢复持久化 retry；snapshot 包含无 secret runtime identity 并在 consume/execute 前校验；审批 continuation 分离 claim/load/validation/restore/consume/dispatch/status persistence/continuation/release；各种 pre-consume error 是 request-level，不污染 fatal trace；demo 使用 `startDemoSession()`；公开 API 固定 `(runId, approvalId)`；approved no-progress 只写一个完整 terminal trace。
- Reviewer 链：`Confucius` 因模型容量失败无证据；`Darwin` 发现 consume 后 approval-store failure 和直接组合时非 canonical path；`Ohm` 发现 consume 前更新 approval status 会破坏 pending run；`Pasteur` 发现 rollback 变体两个 Important，设计简化为 consume 后才更新 approval status；`Franklin` 发现相对 mock path 从 CWD 解析；`Hegel` 最终报告无 Critical/Important。
- 后续修复：consume/trace 后持久化 status；consume failure 归一化为 `approval_snapshot_unavailable` 并保留状态/snapshot；runtime identity 对存在路径 realpath，对缺失路径 lexical absolute；直接组合时相对 mock path 从 canonical workspace root 解析。
- V0 权衡：hard termination 后不自动恢复；consume 前可能残留 claim，consume 后不 replay 动作。
- TDD：初始 focused tests 因 `src/feedback/engine.ts`、`startDemoSession()` 缺失而 RED；scoped review 因 status update failure 和 symlink identity RED；最终全部 GREEN。
- 验证：core 27、snapshot 6、acceptance 6、feedback engine 2 passed；ci:offline 139 passed、1 skipped；typecheck、diff check 通过。
- 提交：`e9e752dd6adeef782c0af3d0c4df8dc2542e9e6e`（`fix: address integration review findings`）。
- 人工修改：外部 finding 由人工提供；未观察到直接编辑。

## 2026-08-04 - REVIEWFIX-005 - PR #4 终态审批与运行时身份修复

- 触发的 skills：`superpowers:receiving-code-review`、`superpowers:test-driven-development`。
- 人工指令：保持 PR #4 open，修复两个外部 Important；不合并、不开始 Tasks 10–17。
- 修复：终态后重复 approve/reject 返回 request-level `approval_not_pending`；pending 但 snapshot 缺失返回 `approval_snapshot_unavailable`；请求错误不写 fatal trace、不返回随机 traceId、不执行 pending tool；runtime identity 加入 `feedbackRetryPolicy`、canonical memory/trace path、OpenAI-compatible `credentialRef`；等价 relative/symlink path canonicalize 到相同 identity。
- TDD：core tests 出现 7 个预期 RED；修复后 35 tests GREEN。
- V0 权衡重申：普通异常/request error 通过 catch 释放 claim；hard termination 不能执行 cleanup。consume 前状态保留但可能需清理 stale claim；consume 后不自动 replay。
- Scoped reviewer：`Lovelace`（`019fcb79-306a-7553-a0dc-6976ccfce9bc`）无 Critical/Important；一个 Minor 文档顺序已修复，使 SPEC/PLAN 说明 approval-record validation 先于 snapshot load。
- 验证：core 35、snapshot 6、feedback engine 2、acceptance 6 passed；ci:offline 147 passed、1 skipped；typecheck、diff check 通过。
- 提交：`43257b595607db3425ae5da641511712d86dbd7b`。
- 人工修改：finding 由人工提供；无直接编辑。

## 2026-08-04 - DOCS-ONLY - PR #4 崩溃权衡澄清

- 人工指令：代码审查无新 Critical/Important；merge gate 前只做 docs-only 权衡澄清。
- 修改文件：`SPEC.md`、`PLAN.md`、`AGENT_LOG.md` 和 PR #4 描述。
- 决策：普通异常/request error 仍通过 catch 释放 claim；exclusive claim 后硬终止不自动恢复；consume 前状态保留但遗留 claim 可能需 operator 清理；consume 后到 dispatch 期间不 replay；claim lease、TTL、PID check 和自动 stale-claim recovery 不属于 V0。
- 验证：`git diff --check` exit 0，仅 CRLF warning；提交前 status 只包含上述三份文档。
- Docs-only 提交：`a3312aeaa432ad2150dfe0c00b1d969f4ab66488`。

## 2026-08-04 - Task 10 - 实验性 OpenAI-Compatible Provider

- Branch/worktree：`feature/delivery`，路径 `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`。
- Baseline：`30b08d8a48b0c1748b2e2712ab07c907e0abdd2c`。
- Implementer：`Rawls`（`019fcbb1-3b67-7e50-a3f7-445c02a235c3`）。
- 范围：仅 Task 10，包括 injected mock HTTP transport、单轮非流式请求转换、`LlmOutput` 响应转换、固定 timeout 和基础标准化错误。
- TDD：Provider 文件不存在时 RED；focused 6 tests 和 typecheck GREEN。
- Reviewer：`Ampere`（`019fcbbb-dd39-7ea2-81bd-57b7d9653218`）无 Critical，发现一个 Important：secret-leak tests 未注入含 credential 的 failure。
- 修复：增加含 credential 的 HTTP/transport failure fixture；标准化 Provider-shaped transport error；timeout 改用 fake timer；malformed response 覆盖缺 `message` 与缺 `action`。
- Re-reviewer：`Halley`（`019fcbc2-d41c-7b40-a07e-01676f641c33`）确认全部处理，无新 Critical/Important。
- 验证：Provider 6 passed；typecheck、diff check；完整 tests 153 passed、1 skipped。
- 提交：`dc6e53e67a9eee323bab4b02e73d87b2317192e3`、`ad09b8bc21b4a233054344e50be218cee502b98e`。
- 人工修改：无。

## 2026-08-04 - Task 11 - CredentialStore 与首次运行凭据流程

- 同一 delivery worktree；Baseline `4961e594e4e22958ee5936c3115678d7e6142c8e`；Implementer `Plato`（`019fcbc7-6012-7c51-914a-746d98ffc122`）。
- 范围：`CredentialStore`、lazy OS keychain adapter、environment/`.env` fallback，以及供后续 CLI wiring 复用的首次运行 helper。
- TDD：credential modules 不存在时 RED；初始 focused GREEN，ci:offline 159 passed、1 skipped。
- Reviewer `Goodall`（`019fcbcd-8f71-79d0-b15e-5370966af83a`）发现三个 Important：keychain failure 不 fallback、lazy-load 只证明 injected loader、public status 暴露 backing source。
- 修复：keychain load/read failure 继续 fallback；默认 mock-only 路径若 import/init `osKeychain` 或 `keytar` 则测试失败；public status/first-run result 只暴露 present/missing 或 required。
- Re-reviewer `Pascal`（`019fcbd3-8988-7571-822e-f49595ede569`）确认全部处理。
- 验证：credential 8 passed；typecheck；ci:offline 161 passed、1 skipped；diff check。
- 提交：`4be2d88cf497987db5ef5994128285a8a2d4f8e5`、`d94d82dc8636ec4ca419d92e5e3677673db650a1`。
- 人工修改：无。

## 2026-08-04 - Task 12 - 可用 CLI

- 同一 delivery worktree；Baseline `14d796be25de203a938db24a311acd63d319b609`；Implementer `Cicero`（`019fcbd8-30bb-7772-a30c-0f5f3dbcb683`）。
- 范围：Commander CLI 的 run、demo、trace、config validate、provider check、credential set/status/clear、approve/reject、version、稳定 exit code 和真实模块 wiring。
- TDD：CLI 文件不存在时 RED；初始 9 tests GREEN，build:server 通过。
- Reviewer `Boyle`（`019fcbe1-cc85-7902-9ba7-690c75252df5`）发现两个 Important、两个 Minor：未知命令 exit 0、credential error 可能回显 secret、help 返回 usage failure、命令接口覆盖薄。
- 修复 1：未知命令 exit 2；credential storage failure 使用通用输出；`--help` exit 0；测试覆盖 status/clear、provider check、hidden prompt 和 exit。
- Re-reviewer `Banach`（`019fcbe7-c83f-79f3-9ffa-3d59f879679f`）发现新 Important：`--` 后的位置参数 `--help` 仍可强制 exit 0。
- 修复 2：移除 raw argv help detection；增加 `run --config missing-config.json -- --help` 仍 exit 2 的回归。
- Re-reviewer `Poincare`（`019fcbec-4c25-7ec3-8d78-b8a83d692366`）确认处理。
- 验证：CLI 14 passed；build:server；完整 tests 175 passed、1 skipped；diff check。
- 提交：`b3f8f9b083b6c4767199f2a317ef46ab292c0a6b`、`ff6bcef63e6c06838a31aba48b6bba608d45b809`、`340b1aff2766e6f3d03b9e46c1a6e149b8f52b5d`。
- 人工修改：无。

## 2026-08-04 - Task 13 - Fastify Web API

- 同一 delivery worktree；Baseline `fafe29f38f8456b5e488e7677dfb7d3f79d73ba9`；Implementer `Erdos`（`019fcbef-e8f0-7a61-93d0-9d4fcd41de15`）。
- 范围：Fastify `createServer()`、`/healthz`、scenario listing、mock demo、trace lookup、带公开 `approvalId` 的 approve/reject、public-demo 输入拒绝、存在时提供 `dist/web`、`start.ts`。
- TDD：server 文件不存在时 RED；focused 12 tests 和 build:server GREEN。
- Reviewer `Kepler`（`019fcbfa-0bc3-7e80-a39a-481a5f44a3f8`）发现两个 Important：结构化 approval error 被隐藏为 HTTP 500；误提交 `.superpowers/sdd/PLAN/task-13-report.md`。
- 修复：approval request error 映射到稳定公开 code 与 409/503；正常提交删除误跟踪 scratch，保留本地 ignored report。
- Re-reviewer `Socrates`（`019fcc00-5417-79f2-9a0a-bb30abbc2a6b`）确认处理。
- 验证：web 14 passed；build:server；ci:offline 189 passed、1 skipped；diff check。
- 提交：`1d4854fab5cccd012814a9ea3917be5f93748178`、`1c962b5`、`5634b606f837e5990dd42773ef3dbf42d1fc2641`。
- 人工修改：无。

## 2026-08-04 - Task 14 - React WebUI

- Baseline `e68607ef0c951cf7efaf29aa5d3a9d051c1da271`；Implementer `Linnaeus`（`019fcc04-f165-7773-a85f-2b51cd2f4cfe`）。
- 范围：Vite React entrypoint、单页 API-backed 操作界面、scenario select、run/trace/feedback/stop reason、pending approve/reject。
- TDD：`App.tsx` 不存在时 RED；focused test、build:web、typecheck GREEN。
- Reviewer `Descartes`（`019fcc0e-41fc-77b3-b288-60f660338101`）发现两个 Important：请求进行中控件仍启用；测试未点击 approve/reject 或验证请求/刷新状态。
- 修复：任一 approval request in-flight 时禁用两控件；RTL 测试点击并验证 `approvalId` payload 和刷新后的 status/trace。
- Re-reviewer `Kuhn`（`019fcc13-cecb-74c3-845a-ec45908a6158`）确认处理。
- 验证：WebUI 3 passed；build:web 有已知非失败 outDir warning；typecheck；完整 tests 192 passed、1 skipped；diff check。
- 提交：`3cca93e32bca75d39ced4edb8fd4a7f3101a0936`、`fdace666c7f9522288a44a6a17e244f0e03fa214`。
- 接受说明：Vite 因要求的 `dist/web` 位于 app root 外而提示不会自动清空，warning 不导致失败。

## 2026-08-04 - Task 15 - Windows 单文件 Binary

- Baseline `a27d1e19769d3f4f337ba09bc9ede99357c5d759`；Implementer `Dalton`（`019fcc18-3bce-7731-8a9c-7672fd592ea4`）。
- 范围：`@yao-pkg/pkg`、`node22-win-x64`、`artifacts/nju-agent-harness-win-x64.exe`、keytar native asset、demo assets 和未来 Windows CI smoke 列表。
- TDD：build script 不存在时 RED；mock JSON 未进 pkg assets 时 `demo guardrail-block` smoke RED；最终 packaging、binary build、version/demo smoke GREEN。
- Reviewer `Dirac`（`019fcc2d-88f4-7eb0-88ac-10ae895ef8d0`）发现一个 Important：native-addon 测试匹配注释而非真实 `pkg.assets`。
- 修复：解析 `package.json` 并断言 `node_modules/keytar/build/Release/keytar.node`。
- Re-reviewer `Lorentz`（`019fcc35-fdf2-7f21-8aff-037f64a463b5`）确认处理。
- 验证：packaging 3、credentials 8 passed；typecheck；完整 tests 195 passed、1 skipped；build:binary；binary version exit 0、`0.1.0`；guardrail demo exit 4（预期）。
- 接受的环境限制：本机 Windows keychain logon-session error 阻塞 credential lifecycle smoke，在 binary 外也可复现；判定为环境限制而非 pkg failure。未来交互式 Windows CI 应执行列出的 lifecycle smoke。
- 提交：`066c1890e69c80dbac938f443a1729b1e2af1cc1`、`e2a5347a64a45e1afd2dbc21449fd66d31e3c8bb`。

## 2026-08-04 - Task 16 - Docker 与 Render 公网 Demo 路径

- Baseline `9e163b77d1f4f5e1aa18a382c6d77cab3f8053f5`；Implementer `Pauli`（`019fcc3a-1a51-70c2-8c66-7576f61bd261`）。
- 范围：Docker 源码构建、`$PORT` Web 服务、`MOCK_ONLY=true`、`render.yaml`、Docker smoke script、README Docker/Render 说明。
- TDD：packaging 文件不存在时 RED；加入 Dockerfile/Render/smoke/README 后 GREEN。
- Reviewer `Ptolemy`（`019fcc52-aa61-7db1-aedb-b5678fd7e4b8`）发现一个 Important：`COPY . .` 无 `.dockerignore`，可能复制 secret、host dependencies、runtime trace/state 和 build artifact；另有 exact health 200 与 bounded readiness 的 Minor。
- 修复：`.dockerignore` 排除 `.git`、node_modules、`.env*`、credential store、key/cert、`.harness`、trace/build/artifact、tool cache；smoke 使用 30 次有界 readiness 和精确 HTTP 200。
- Re-reviewer `Euler`（`019fcc5f-03ae-7f23-ae2d-b3472262afd9`）确认两项修复，无 Critical/Important。
- 验证：packaging 4、focused Web 18 passed；build、typecheck 通过；本机无 Docker/POSIX `sh`，未执行 runtime smoke，仍作为 Task 17 最终验证项。
- 提交：`9e4a5be73de15c42329730bfede6dcca98810905`、`bb73fc4fed7a70be96c5c693e67b536b264d2ec9`。
- 接受说明：未来可扩展 `.p12`、`.pfx` 等少见 credential bundle extension，但 V0 不要求。

## 2026-08-04 - Task 17 - 双 CI 与最终交付门禁

- Baseline `9181964`。
- 范围：GitHub Actions、NJU GitLab CI、README 交付章节、CI/CD 证据占位、reflection 骨架、deterministic demo script 和最终门禁。
- TDD：缺少 workflow、GitLab CI、ci evidence、reflection 和 README 章节时出现 6 个预期 RED；加入后 6 tests GREEN。
- 实现说明：GitHub 运行 offline tests、demo、Docker、Windows binary/smoke/artifact；GitLab 含 `unit-test` 并调用同一 scripts；外部 URL 全部标为 pending，未虚构；`REFLECTION.md` 仅骨架并要求学生撰写 1500-2500 中文字；Vitest 禁用 file parallelism 以稳定 CI timeout tests，不改变 Harness 行为。
- 验证：CI/docs 6 passed；demo、build、ci:offline（205 passed、1 skipped）、build:binary 通过；binary version exit 0，guardrail exit 4；本机未安装 Docker，未运行 runtime smoke。
- Reviewer `Bernoulli`（`019fcc6f-b4f7-7dd0-bc6e-b14f726d4794`）发现一个 Important：Windows smoke 未检查 `--version`、`config validate` exit code，后续预期非零可能掩盖失败。
- 修复：增加 `$LASTEXITCODE` RED 覆盖和每条 smoke 的显式检查；增加 GitLab DinD 变量和 README 预期 exit code。
- 提交：`fae9940939c24ce5c2c04837bd4c180d9fd7fce8`、`0e7e35d095bff29e90d7a7dfbdb2e3805d99a1b8`。
- 最终 reviewer `Avicenna`（`019fcc79-658b-77a1-92ff-58313408adb0`）发现 CLI 只为 Provider 解析 credential，未向 `JsonTraceStore` 提供同一 secret，模型回显的 parsed message/action 可泄漏。
- 修复轮 1：RED CLI regression 证明泄漏；默认 composition 将同一 secret list 传给 trace store；focused 26 tests、typecheck、diff check 通过。
- `Newton`（`019fcc82-d4ae-7261-8130-920dd765005a`）发现 memory checkpoint 与 approval snapshot 仍可泄漏。
- 修复轮 2：扩展到 `JsonMemoryStore`、`FileRunSnapshotStore`，增加真实持久化 RED；focused 38 tests 通过。
- `Jason`（`019fcc89-aed9-7b51-b652-32146e6fcb62`）发现 CLI `RunResult` 仍可打印 secret，snapshot test 未证明 model-controlled field leak。
- 修复轮 3：CLI run/approval JSON 输出使用同一 secret list 脱敏；snapshot regression 将 secret 放入 pending action command；focused 38 tests 通过。
- `Averroes`（`019fcc8e-d091-7001-aac1-0d27f04e5438`）发现 approval record 仍持久化 secret，且字段名脱敏隐藏非 secret `credentialRef`，破坏 runtime identity。
- 修复轮 4：approval record 脱敏，字段名脱敏不再将 `credentialRef` 当 secret；focused 40 tests 通过。
- 最终修复提交：`f7dea6ef2c60d95291490352da15a15b5c299248`、`52c2433952ce995dbb7ad76684c5031087e1bf8d`、`df6e60099e9fa16385b3065015141137a090eb3c`、`dbf55e71d9d0d834694c85c64e2247ea700ab34f`。
- 人工修改：无。

## 2026-08-04 - Delivery Pre-PR Review Fix

- Branch/worktree：同一 `feature/delivery`；Baseline `ea143945c98fdd5e140939afead3640a1d2a331b`；仅最终 pre-PR review-fix。
- SHA 校正：完整确认 `f7dea6e`、`52c2433`、`df6e600`、`dbf55e7` 为上文完整 SHA。
- TDD RED：timeout 未传递/abort `AbortSignal`；非 JSON HTTP 500 被误分类为 transport failure；含 secret 的 pending executable state 被持久化为 redacted command，普通真实 Provider approval resume 仍需保护。
- 修复：`OpenAICompatibleRequest` 加 `signal`，每次调用使用 `AbortController`；fetch transport 转发 signal，安全读取 text，容忍非 JSON error body 并保留 HTTP status classification；含 configured secret 的 pending state 在持久化前 fail closed，不存储或执行 `[REDACTED]` action；保留非 secret `credentialRef` identity。
- Focused 验证：Provider 6、CLI 18、snapshot 8、core 35、trace+memory 10 passed；typecheck 通过。
- 实现修复提交：`f66325439eeb6e72a574c6b23c6713a07ad28831`。
- Scoped reviewer `Gauss`（`019fcd0a-ce1b-7970-88ae-e3fcb439aa9b`）发现一个 Important：secret 只存在于 snapshot-only context 时，`waitForApproval()` 可能先保存 approval record，再因 snapshot persistence 失败。
- 修复：新增 goal/context secret RED；先保存/验证 snapshot，再写 approval record；后者失败时删除 snapshot。focused CLI/core/snapshot 均通过。
- 提交：`5ed0d2e416d741882fb5f6fbae232b251d7b1496`。
- Full-suite 稳定性：一次 ci:offline 在 focused tests 通过后失败，原因是慢 jsdom WebUI worker 启动超时并使 server health check 饿死。RED 要求 `vitest.config.ts` 设置 `maxWorkers: 1`；保留 `fileParallelism: false` 并加入该设置。CI tests 3 passed、typecheck、ci:offline 212 passed、1 skipped。
- 人工修改：无。

## 2026-08-05 — DELIVERY-001 — 最终交付门禁：移除 GitLab DinD 并同步契约

- 触发的 skills：`superpowers:executing-plans`、`superpowers:brainstorming`。
- 仓库：`feature/delivery` at `b7102c9`。
- 任务：最终门禁 Phase 1——修复 GitLab CI、同步契约、测试、更新 PR #5、合并 main、合并后验证；Render 延后人工操作。
- Phase 1A 审计：分支 clean；remotes 为 GitHub `origin` 与 NJU GitLab `nju`；环境无 `gh`，PR 操作人工完成；`ae2a74f` 已移除 GitLab Docker job；CI tests 已断言无 DinD。
- 已同步：GitLab CI 只含 `unit-test`；GitHub workflow 覆盖 offline/Docker/Windows；CI、Docker、README tests 基本正确。
- 需修复：GitLab CI 残留 unused `package` stage；SPEC §15 仍称 GitLab 跑 Docker；PLAN/SPEC_PROCESS/AGENT_LOG 未记录决策；README 平台职责不清；ci evidence 的 GitLab pipeline pending。
- Phase 1B：删除 `package` stage；SPEC 改为 GitHub 覆盖 Docker/Windows，两个平台都跑 offline+demo；PLAN/SPEC_PROCESS 记录 DinD mount permission denied 与 shared runner 无 privileged capability；README 明确职责并补 credential CLI；ci evidence 更新状态。
- 契约测试已对齐：GitLab 必须 `unit-test` 且不得含 `docker:27-dind`/`DOCKER_HOST`；Docker tests 验证 Dockerfile/render/.dockerignore/smoke。
- 剩余 pending：Render deploy/health/demo；学生 Reflection；真实 Render URL 的最终 evidence commit；该提交的 GitHub+GitLab PASS。
- 本阶段人工修改：无。

## 2026-08-05 — DELIVERY-002 — Render 部署证据与评审指南

- 触发的 skills：`superpowers:brainstorming`、`superpowers:executing-plans`。
- 分支：`docs/render-evidence`，从 `main` at `5ff9b45` 创建。
- 范围：课程要求审计、Render 验证、示例配置修复、README evaluator guide、设计文档同步、测试同步、验证、提交/PR。

### Part 1：课程要求审计

- 阅读两份课程 reference；创建 28 项 `final-checklist.md`；26/28 PASS、1 PARTIAL（GitLab URL）、1 PENDING（Reflection）。

### Part 2：Render 公网 WebUI 验证

- 对 `https://nju-agentharness-demo.onrender.com/` 执行 14 项 API 测试：根路径与 health 200；scenarios 精确 4 个；guardrail 2 rounds；feedback correction 4 rounds；no-progress 2 rounds；approval approve/reject 保持同一 runId/traceId 且动作分别执行一次/不执行；6 种非法输入均 400 `invalid_request`。
- 证据写入 `docs/verification/render.md`；deploy SHA 当时等待人工从 Dashboard 读取。

### Part 3：示例配置修复

- 缺陷：示例配置引用不存在的 `examples/mock-script.json`。
- 修复：创建 `examples/mock-scripts/basic-run.json`，两轮读取 README 后完成；更新 config path。
- TDD：新增存在性与完整 harness run 两项测试；GREEN 为 13 tests（原 11 + 新 2）。

### Part 4：README 评审指南

- 顶部加入 Evaluator Quick Start、公网 URL 和 5 分钟审计路径。
- 增加 10 条 CLI 命令与 exit code 表、demo 场景表、16 个配置字段、两种 Provider 示例与 credential 命名约定。
- 扩展 WebUI：公网/本地、API table、安全边界、免费实例说明。
- 扩展 Distribution：Actions artifact、源码构建、Docker 次要路径。
- 依据已安装 package metadata 将许可证拆为 Runtime / Web Build / Test / Packaging。

### Part 5：设计与过程文档同步

- SPEC 移除 temporary 表述；PLAN 增加 Render Evidence；SPEC_PROCESS 记录示例配置缺陷和 README 转换；AGENT_LOG 记录本条；ci evidence 加 Render/health/scenario/approval/invalid-input，GitLab/最终 CI/reflection 当时 pending。

### Part 6：测试同步

- `tests/docs/readme.test.ts` 验证真实 Render URL、quick start、render/checklist、CLI、demo、Web/API、artifact、安全/限制；不再全局要求 placeholder；GitLab URL、reflection、final CI 单独管理。

### Part 7：验证

- README tests、CI/Docker tests、typecheck、ci:offline（23 files，214+ tests）、demo、build、binary、diff check 全部 PASS；binary 为 PE32+、76+ MB，记录 SHA-256。

### 剩余 pending

- 学生 Reflection；最终 evidence commit 的 GitHub+GitLab PASS。人工修改：无。

## 2026-08-05 — DELIVERY-003 / FINAL-EVIDENCE — 最终证据对账与收口

- 触发的 skills：`superpowers:using-git-worktrees`、`superpowers:test-driven-development`、`superpowers:verification-before-completion`、`superpowers:requesting-code-review`、`superpowers:finishing-a-development-branch`。
- 分支：`docs/final-evidence`，从 `origin/main` at `07e7976...` 创建。
- Candidate：`07e7976942f54db3e0206bde6c1608474b9e92d9`。

### 证据验证

- GitHub Actions run #30994601454：API 验证 success，head main/SHA `07e7976...`；3 jobs 全 PASS。
- NJU GitLab pipeline #317991：学生在认证 UI 人工确认 URL/PASS，`unit-test` PASS；git refs 确认 `origin/main` = `nju/main` = candidate。
- GitHub Release 1.0：API 确认非 draft/prerelease、target main；下载资产 `nju-agent-harness-win-x64.exe`，76,950,832 bytes，SHA-256 `B23EA583...`，PE32+ x86-64。
- Render：health 200 `{"status":"ok"}`；4 scenarios；deploy SHA `07e7976...` 由 Dashboard 人工确认。

### TDD：finalEvidence.test.ts

- RED：更新文档前 26 个断言中 18 个失败；checklist 缺完整 SHA，ci.md tests 使用旧 label。
- 修复：checklist 写完整 candidate；readme test 改为新结构 heading 与真实 URL。
- GREEN：26/26。

### 文档修复

- ci.md 围绕单一 runtime-verified candidate 重构，移除旧分支和旧 SHA，填入真实证据。
- render.md 填 deploy SHA、main、live，删除 pending。
- checklist 更新 PR 数 6、CI URL、Release、Render SHA；仅 Reflection PENDING。
- README 加 evaluator/submission links；修正 provider check、扁平 llm 字段、精确 credentialRef、Release 优先级。
- PLAN/SPEC_PROCESS/AGENT_LOG 加收口记录并清除 placeholder；SPEC 修正扁平字段列表。

### 验证

- `npm test`：24 files、238 tests PASS；ci:offline、demo、build、binary、diff check PASS。

### 剩余 pending

- 学生本人撰写 1500–2500 中文字 Reflection。
- Reflection commit 后确认最新 GitHub Actions 与 GitLab `unit-test` PASS。
- 上传课程平台。

### 经验总结

- 跨平台测试路径应使用 `fileURLToPath()`；`new URL().pathname` 在 Windows 会产生双 drive-letter。
- 需要覆盖完整 Harness 的 CLI 测试使用 `createCli()` 比 `execSync` 更稳健。
- 证据文档应围绕单一 runtime-verified candidate，而不是累积历史 run。
- 人工确认的 GitLab UI/Render Dashboard 证据应明确 provenance，并与 agent 通过 API/git ref 验证的证据区分。
