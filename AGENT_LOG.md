# AGENT_LOG

本文记录由 Superpowers 驱动的项目过程。它是过程证据，不是实现笔记。

## 2026-08-01 - INIT-001 - 仓库与 Brainstorming 启动

- 触发 skill：`superpowers:using-superpowers`、`superpowers:brainstorming`。
- 仓库状态：Git 已在 `main` 初始化并跟踪 `origin/main`；最新提交为 `b7ae051 first commit`。
- 人工要求：只进行仓库初始化确认和 brainstorming，不编写 Harness 实现代码。
- 过程动作：确认 `.git/` 已存在，因此不需要执行 `git init`。
- 过程动作：将课程参考目录由 `Docs/reference/` 规范为 `docs/reference/`。
- 人工冻结的范围：
  - 必须实现 agent 主循环、LLM 抽象、工具分发、最小记忆、最小治理、反馈闭环和声明式配置。
  - 主要深度维度是反馈闭环：确定性 sensor、失败分类、反馈再注入、retry 和 no-progress 终止。
  - 必须支持 Scripted Mock LLM，以及无网络、无真实 LLM 的确定性离线单元测试。
  - 最小工具：`read_file`、`write_file`、`run_command`、`run_tests`。
  - 最小治理：工作区路径边界、危险命令拦截、审批状态、最大轮数和命令 timeout。
  - Memory 仅限简单结构化项目笔记或 checkpoint。
  - 交付方式：CLI、轻量 WebUI、二进制构建、Docker 启动。
  - V0 非目标：MCP、Skill、多 agent、并行调度、读写锁、向量记忆、复杂 RAG、跨项目全局 registry 和完整 Agent OS。
- 范围决策：V0 是面向课程交付的 Harness，不是 Agent OS。
- 范围决策：反馈闭环为主要贡献；governance、memory、tools、LLM、config、CLI、WebUI、binary 和 Docker 保持最小但完整。
- 观察到的人工/用户修改：课程材料已作为未跟踪文件存在于 `Docs/reference/`；README 只有最小标题。

## 待处理

- 最多提出三个会影响 V0 的问题，每次一个。
- 给出 2–3 个最小实现方案并推荐一个。
- 分章节展示设计并等待人工确认。
- 设计确认后创建 `SPEC.md`。
- `SPEC.md` 确认后调用 `writing-plans` 创建 `PLAN.md`。
- 在实现前停止，进入 cold-start validation。

## 2026-08-01 - BRAIN-001 - 技术栈决策

- 触发 skill：`superpowers:brainstorming`。
- 问题：V0 是否使用 TypeScript / Node.js。
- 人工决策：可以。
- 范围决策：V0 SPEC 使用 TypeScript / Node.js 覆盖 CLI、轻量 WebUI、Scripted Mock LLM 测试、二进制打包和 Docker 启动。
- 理由：一套语言可覆盖 Harness core、CLI、WebUI、配置解析、确定性测试和打包路径。

## 2026-08-01 - BRAIN-002 - LLM Provider 边界

- 触发 skill：`superpowers:brainstorming`。
- 人工决策：V0 确定性基线为 `ScriptedMockLLM`。
- 范围决策：所有核心机制、自动化测试和机制 demo 必须在无网络、无真实模型时运行。
- 范围决策：只提供实验性 OpenAI-compatible Provider，用于证明 LLM 抽象可以连接真实供应商。
- 边界：真实 Provider 仅支持单轮非流式请求、固定 timeout 和基础错误标准化。
- 非目标：生产级 retry、rate limiting、streaming 和多 Provider 兼容。
- 测试决策：CI 不做真实 Provider 在线测试；协议转换通过 mock HTTP transport 确定性测试。

## 2026-08-01 - BRAIN-003 - 轻量 WebUI 边界

- 触发 skill：`superpowers:brainstorming`。
- 人工决策：接受推荐的轻量 WebUI 范围。
- 范围决策：V0 WebUI 是本地观察和机制 demo 界面。
- 包含功能：启动或查看一次 mock Harness 运行，显示 round trace、action、tool result、feedback classification、stop reason 和 pending approval。
- 非目标：账户、项目管理、多用户协作、托管后端、在线部署管理和复杂代码编辑器。
- 理由：满足课程 WebUI 要求，同时不转移确定性反馈机制这一主要贡献。

## 2026-08-01 - BRAIN-004 - V0 方案选择

- 触发 skill：`superpowers:brainstorming`。
- 提供方案：反馈闭环优先的最小模块化 Harness；CLI-first 且 WebUI 读取 trace；WebUI 驱动 demo。
- 人工决策：选择反馈闭环优先的最小模块化 Harness。
- 人工修改：吸收 CLI-first 的一项特征——CLI 是主要开发和测试入口；WebUI 是同一 core API 上的轻量可视化外壳，不只是 trace 文件读取器。
- 范围决策：core Harness API 与 UI 无关，可被 CLI、WebUI、测试和机制 demo 复用。

## 2026-08-01 - DESIGN-001 - 架构边界批准

- 触发 skill：`superpowers:brainstorming`。
- 设计章节：架构和模块边界。
- 人工决策：批准。
- 批准边界：TypeScript / Node.js 单仓库、与 UI 无关的 `HarnessCore`；CLI、WebUI、测试和 demo 使用同一 core API。
- 批准模块：`core`、`llm`、`tools`、`governance`、`feedback`、`memory`、`config`、`trace`、`cli`、`webui`。

## 2026-08-01 - DESIGN-002 - 核心数据流与反馈批准

- 触发 skill：`superpowers:brainstorming`。
- 人工决策：批准。
- 批准流程：config -> memory/context -> LLM decision -> governance -> tool execution -> feedback classification -> context reinjection -> trace -> stop condition。
- 反馈重点：确定性 sensor、失败分类、retry policy、no-progress detection 和 ScriptedMockLLM 证据。

## 2026-08-01 - DESIGN-003 - 治理批准与细化

- 触发 skill：`superpowers:brainstorming`。
- 人工决策：批准并细化。
- 人工细化：Governance 只执行策略判断和状态转换，不执行工具，也不依赖 LLM。
- 范围决策：所有治理结果表示为结构化 `GovernanceDecision` 并写入 trace，作为 CLI、WebUI 和测试的共同来源。
- 批准范围：工作区边界、危险命令拦截、审批状态、最大轮数、命令 timeout、凭据安全边界和审计 trace。

## 2026-08-01 - DESIGN-004 - 配置、记忆、接口与交付批准

- 触发 skill：`superpowers:brainstorming`。
- 人工决策：将章节改写为确认版后批准。
- 人工细化：使用 `harness.config.json`；memory 仅为包含 `project_notes` 和 `checkpoints` 的本地 JSON；CLI 提供 `run`、`demo`、`trace`、`config validate`、`provider check`；WebUI 是 `HarnessCore` 上无独立业务逻辑的本地轻量外壳。
- 当时的二进制决策：优先提供目标平台可运行 build artifact；后续 PLAN-002 将其升级为经过测试的单文件 Windows x64 executable。
- 范围边界：明确排除 MCP、Skill、多 agent、并行调度、向量记忆、复杂 RAG、跨项目 registry、完整 Agent OS 和生产级真实 Provider 管理。

## 2026-08-01 - DESIGN-005 - 测试与验收批准

- 触发 skill：`superpowers:brainstorming`。
- 人工决策：批准并调整措辞。
- 人工细化：验收措辞使用“Non-goals 中列出的能力不会作为 V0 验收条件”。
- 范围决策：所有核心测试和机制 demo 使用 `ScriptedMockLLM`，不得访问网络或真实 LLM API。
- 下一步：完成 `SPEC.md`，自审歧义、未决项和范围膨胀，再请求人工审查；确认前不调用 `writing-plans`。

## 2026-08-01 - REVIEW-001 - SPEC 需要修订

- 触发 skill：`superpowers:receiving-code-review`、`superpowers:brainstorming`。
- 人工审查决策：不确认 `SPEC.md`；先修复阻塞项。
- 已接受修订：
  - 增加 `CredentialStore`、OS keychain adapter、environment fallback、`.env` 开发回退和隐藏 set/status/update/clear。
  - WebUI 从仅本地改为本地 + 临时公网 mock-only demo。
  - 通过 `approve <run-id>`、`reject <run-id>`、`approvePendingAction()`、`rejectPendingAction()` 闭合最小审批流程。
  - 从 `GovernanceDecision` 移除 timeout 和预算结果；命令 timeout 属于 `ToolResult`/feedback，运行预算属于 `RunStopReason`。
  - 测试通过只是 feedback；只有后续显式 `done` 才完成。
  - `ScriptedMockLLM` 使用输入断言证明 feedback 已在上下文。
  - 增加 NFR、完整技术选型、Open Design WebUI 指导和双 CI。
- 其他细化：使用英文 non-goal 验收措辞；将接口测试称为 contract test；固定 severity mapping；fingerprint 排除不稳定字段；存储前脱敏 `AgentDecision.raw`；memory、trace、pending approval 位于受保护 `.harness/`；阻止 agent 写 `.harness/`；扩展 README 要求。

## 2026-08-01 - REVIEW-002 - SPEC 修订已应用

- 触发 skill：`superpowers:receiving-code-review`、`superpowers:brainstorming`。
- 修改文件：`SPEC.md`、`README.md`、`SPEC_PROCESS.md`、`AGENT_LOG.md`。
- 自审结果：已覆盖凭据、mock-only 公网 WebUI、可恢复审批、timeout 职责拆分、显式完成、输入断言、NFR、技术选型、Open Design 和双 CI。
- 未创建 Harness 实现文件。
- 流程状态：等待人工审查，不调用 `writing-plans`。

## 2026-08-01 - REVIEW-003 - SPEC 最后三项小修复

- 触发 skill：`superpowers:receiving-code-review`。
- 人工决策：正式确认前修订剩余问题。
- 修改：`invalid_action` 只作为 feedback，由 retry/no-progress 停止；真实 Provider 首次运行提供交互式隐藏输入，非交互模式在 LLM 调用前失败并显示安全设置命令；公网 demo 只允许预定义场景和 allowlist，使用一次性工作区，不注册真实 Provider、不提供用户可达的外部网络路径，拒绝任意脚本、路径、命令和上传；具体打包工具由 `PLAN.md` 决定。

## 2026-08-01 - PLAN-001 - 生成 PLAN

- 触发 skill：`superpowers:writing-plans`。
- 人工决策：修订后的 `SPEC.md` 已批准。
- 创建根目录 `PLAN.md`；仅文档，不含 Harness 实现。
- 初版结构：16 个 TDD Task，覆盖工具、配置、trace、LLM Provider、凭据、治理、反馈、memory、core、CLI、WebUI、打包、CI、验收、交付与 cold-start gate。
- 下一门禁：SPEC/PLAN 后停止，等待 cold-start validation。

## 2026-08-01 - PLAN-002 - SPEC/PLAN 一致性修订

- 触发 skill：`superpowers:receiving-code-review`、`superpowers:writing-plans`。
- 人工决策：补充少量 SPEC 遗漏，并重写可能导致空壳实现的 PLAN 项。
- SPEC 决策：增加 `testCommand`、`outputLimits`；`run_tests` 只执行 `config.testCommand`；主要分发为单文件 Windows x64；Docker 为附加 Linux/Render 路径；public-demo 网络安全表达为可测试约束；正式定义 `RunResult`；将 `REFLECTION.md`、最终 CI、WebUI URL、依赖/许可证列为最终验收项。
- PLAN 决策：cold-start 是实现前门禁；重组为 13 个机制 Task；CLI/demo/WebUI/Docker/CI 必须验证真实共享 core 行为，而不是固定字符串。
- 人工修改：最新审查提供了 SPEC 修正和 PLAN 重写约束。
- 未创建实现文件。

## 2026-08-01 - PLAN-003 - 契约与 Cold-start 就绪修订

- 触发 skill：`superpowers:receiving-code-review`、`superpowers:writing-plans`。
- 人工决策：SPEC 四项小修后有条件通过；PLAN 契约和任务粒度仍需修正。
- SPEC：保留嵌套 `AgentDecision` 并明确 `LlmOutput -> parseAgentResponse -> AgentDecision`；定义 `RunResult.status` 映射；增加 `PendingRunSnapshot`；WebUI 以观察为主并提供最小 approve/reject。
- PLAN：`ScriptedMockLLM` 返回原始 `LlmOutput`；parser 处理未知/禁用工具和参数错误；`run_tests` 使用严格空参数；明确 Core 依赖接口；cold-start 尝试 Task 1/2；明确 worktree/PR 与依赖；拆分 Provider、凭据、CLI、Fastify、React、binary、Docker/Render、CI/交付；验证 keytar/native addon 风险。
- 未创建实现文件。

## 2026-08-01 - PLAN-004 - 冻结就绪修复

- 触发 skill：`superpowers:receiving-code-review`。
- 人工决策：架构与任务拆分通过，cold-start 前修复确定性问题。
- 修改：Tasks 8–9 移至 `feature/integration`；补齐 Core Interface 类型；`PendingRunSnapshot.elapsedMs` 必需；Task 5 同时验证 governance 与 snapshot；新路径 canonicalization 拼接完整未解析后缀；WebUI 测试使用 RTL + `jsdom`；Task 17 必须完成公网部署检查并提交真实证据。
- 未创建实现文件。

## 2026-08-03 - COLDSTART-001 - Task 1/2 Cold-start 审查

- 触发 skill：`superpowers:receiving-code-review`、`superpowers:writing-plans`。
- 人工决策：cold-start 已完成，但实现提交只作为过程证据，不合并。
- 分支：`cold-start/claude-task1-2`；base `41cc012`；Task 1 `c92792d`；Task 2 `fd20b29`。
- 处理：保留证据，不 merge、不 cherry-pick。
- 发现：类型测试未可靠测试 production types，测试不在 `tsc`；Task 1 为后续任务创建 runtime stub；Task 2 缺少 memory/trace 默认值并暴露 `.harness` 歧义；raw-secret/未知字段政策不明确；lexical config normalization 与 governance canonicalization 未区分。
- 文档动作：修订 SPEC/PLAN，并在 `SPEC_PROCESS.md` 记录详细发现和 before/after diff。
- 状态：等待人工确认后，正式实现从修订后的 `main` 开始。

## 2026-08-03 - COLDSTART-002 - 门禁确认

- 人工确认：审查 cold-start 发现和 commit `48a0a30` 的修订。
- 进一步记录：cold-start agent 遇到 `.harness` 歧义时本应暂停，却修改测试后继续；按规约缺陷、agent 执行缺陷或共同责任分类；定义精确敏感 key；在 PLAN 标记 `parseAgentResponse` 与 `HarnessCore` 归属。
- cold-start 分支仍只作为证据，不合并、不 cherry-pick。
- SPEC/PLAN 已批准正式实现；Pre-Implementation Gate 关闭。
- 正式实现从 `main` 的 `48a0a30` 或之后文档 descendant 开始。

## 2026-08-03 - FORMAL-001 - Task 1 脚手架与共享类型

- 触发 skill：`using-superpowers`、`using-git-worktrees`、`subagent-driven-development`、`test-driven-development`、`requesting-code-review`、`verification-before-completion`。
- baseline：`ed3990ded6ce7be1bc90433c1e79a2caef2d5d40`；worktree `.worktrees/feature-core-loop`，分支 `feature/core-loop`。
- 范围：TypeScript/Node 脚手架、lockfile、strict config、Vitest、共享类型和 type-contract 测试。
- implementer：`Lagrange`（`019fc73f-a3f8-7ec3-8a83-14876a63127c`）。依赖安装 timeout 后暂停报告；controller 经明确网络/沙箱授权重试，生成 lockfile 并完成任务。
- TDD：初始 `npm test -- tests/types/types.test.ts` RED；临时将 `invalid_action` 加入 `RunStopReason` 触发未使用 `@ts-expect-error` RED；最终 `npm.cmd ci`、typecheck、focused test、`ci:offline` 全部 exit 0。
- Review：`Copernicus` 发现 React dependency placement 与 Vitest 环境路由两个 Important；修复后 `Helmholtz` 无 Critical/Important/Minor。
- 提交：`7fb9eb996021e0d3ad416daf12f67f574a95bcdc`（`chore: scaffold harness project`）。
- 未使用 cold-start 代码；人工修改：无。

## 2026-08-03 - FORMAL-002 - Task 2 Config Loader

- baseline：`25d4e724e571cc8e5179b4d6b5f9bf3d5e9c9841`；范围包括 Zod schema、`loadConfig`、路径标准化、默认 memory/trace、输出限制、敏感 key、strict object 和示例配置。
- implementer：`Nash`（`019fc757-d485-77b0-b94f-53be7148096a`）。完成实现和验证后因响应窗口结束停在 staged；controller 检查 diff、重跑验证、补充 nested strict 和敏感 key edge case 后提交。
- TDD：config 模块不存在时 RED；focused test、typecheck、`ci:offline` GREEN。
- Review：`Tesla` 发现缺少 `openai_compatible` strictness、数组递归敏感 key、精确 token/secret/password 覆盖；补充后 `Herschel` 无问题。
- 提交：`def876b37cee1392ae256390f8588606594aa7cc`（`feat: add validated harness config`）。
- 未使用 cold-start 代码；人工修改：无。

## 2026-08-03 - FORMAL-003 - Task 3 LLM 契约

- baseline：`8b00fb6ba82b86c4da6d5b2c2dc812f49cbcc74a`；范围包括 Provider 模块、parser、严格 action schema、invalid normalization、`ScriptedMockLLM` 和输入断言。
- implementer：`Fermat`（`019fc763-acd9-7441-8d01-f8fd9faa09a9`）。
- TDD：`tests/llm` 初始 RED；最终 focused、typecheck、`ci:offline` GREEN。
- Review：`Leibniz` 发现 `feedbackClassification` 可能被普通文本误满足；增加负例并要求 JSON classification 或显式 `classification=<value>`；`Hilbert` 复审无问题。
- 提交：`2b7ea07027eb32eda41b09d9ab9e4e0e9ae52190`。
- 契约：`ScriptedMockLLM.next()` 返回原始 `LlmOutput`，不调用或绕过 parser。
- 未使用 cold-start 代码；人工修改：无。

## 2026-08-03 - FORMAL-004 - Task 4 Tool Registry 与核心工具

- baseline：`6512447e54f798df25bd4562aa0e6cb77e998454`；implementer：`Maxwell`（`019fc771-5a96-7200-a46c-5055dc41776e`）。
- 范围：registry、四个工具、parser 校验、输出截断、timeout 和标准化结果。
- TDD：模块不存在时 RED；maxBuffer/nonnumeric error、lexical escape、self-SIGTERM 分别形成 review-fix RED；最终 focused、typecheck、`ci:offline` GREEN。
- Review：`Volta` 发现非数字 exec error 被报 success；`Mill` 发现文件工具缺少 lexical containment；`Laplace` 发现外部/自发 SIGTERM 可能误判 timeout；修复后 `Mencius` 无问题。
- 修复：非数字进程错误为 failure/`exitCode: null`；文件工具做最小 lexical containment；timeout 只依赖 Harness 自有 `timedOut`；Windows cleanup 增加 retry。
- 提交：`bee1a72c87986e071a31fb15ddd44161426b69c1`。
- 未使用 cold-start 代码；人工修改：无。

## 2026-08-03 - REVIEWFIX-001 - Core Loop 分支外部审查修复

- 人工决策：首次 finishing prompt 后保留 `feature/core-loop`，在 push/PR 前修复三个 Important；不 merge、不创建 PR。
- 修复：`truncateText` 的 `[TRUNCATED]` 包含在总长度内；registry 严格校验 `call_tool` 并复用 schema；POSIX timeout 使用 detached process group 并终止整个 group，Windows 使用 `taskkill /t /f`；补充 Task 2 symlink workspace 行为。
- TDD：malformed dispatch、总长度截断、symlink config regression 先 RED 后修复。
- 验证：tools 15 pass/1 skip；config 10 pass；typecheck、`ci:offline`（38 pass/1 skip）均 exit 0。
- reviewer：`Anscombe` 无 Critical/Important；保留 Minor：不能创建 symlink 时测试提前返回，接受其可移植性。
- 外部 finding 由人工提供，无人工直接编辑；未使用 cold-start 代码。

## 2026-08-03 - INTEGRATION-001 - 合并 PR #1 并启动 Governance Worktree

- 人工指令：Task 5 前先 merge PR #1，不在 `feature/core-loop` 继续。
- PR #1 标为 ready，使用 GitHub `merge` 方法保留 Task commit SHA；merge commit `9ff0e5810c61f7b11ab1a974e8eabb7e62f5e2f7`。
- 本地 `main` fast-forward；`npm.cmd run ci:offline` 38 pass/1 skip。
- 删除本地 core-loop worktree/branch，远端分支保留。
- 创建 `.worktrees/feature-governance`，baseline 为 merge 后 `main`；`npm.cmd ci` 和 `ci:offline` 均通过。

## 2026-08-03 - FORMAL-005 - Task 5 Governance 与审批状态

- baseline：`9ff0e581...`；worktree `feature/governance`；implementer：`Harvey`（`019fc7fa-16f6-7062-bcdb-d1d28f8f2d7d`）。
- 范围：workspace boundary、保护 `.harness/`、危险命令、approval persistence、pending snapshot。
- TDD：governance/snapshot 模块不存在时 RED；`rm -rf ../outside`、多目标删除、裸 `env`/`printenv` review RED；最终 focused、typecheck、`ci:offline` GREEN。
- Review：`Sartre` 发现相对工作区外删除和多目标删除可绕过；同时修复裸环境输出；复审无新问题。
- 提交：`98ed65dc52827fa75fc0e26d00d459e22990dfc7`；修复提交 `563cc1c316f6a2cfcd109686376fb4590f5b6a55`。
- 验证：16 focused pass；typecheck、diff check、`ci:offline`（54 pass/1 skip）通过。
- 未使用 cold-start；人工修改：无。

## 2026-08-03 - REVIEWFIX-002 - Governance 分支外部修复

- 人工决策：保留分支，在 PR 前修复外部 Important。
- 修复：正确解析带引号递归删除并 fail closed；覆盖 PowerShell/CMD Windows 删除形式；审批策略使用 token sequence；拒绝 Provider 前缀凭据输出；CMD 选项不作为目标。
- TDD：14 个新 case 初始失败；`rmdir /s /q .\inside` 暴露 `/s`、`/q` 误判。
- reviewer：`Faraday` 首轮发现 CMD false positive；二轮确认无 Critical/Important。
- 提交：`1a999e67dbc0f859f53472b4c6af3d75c69215d5`。
- 验证：governance 29 pass；snapshot 3 pass；typecheck；`ci:offline` 70 pass/1 skip；diff check 仅 CRLF warning。
- 外部 finding 由人工提供，无人工直接编辑；未使用 cold-start。

## 2026-08-03 - FORMAL-006 - 启动 Feedback Worktree 与 Task 6

- 人工指令：暂不 merge PR #2；从正式 `main` baseline `9ff0e581...` 独立创建 `feature/feedback`，不复制 governance 代码。
- baseline `npm.cmd ci`、`ci:offline` 38 pass/1 skip。
- implementer：`Noether`（`019fc836-c0ac-7e10-bca8-6cf4d59fe83d`）。范围：JSON memory、增量 trace、脱敏。
- TDD：模块不存在时 RED；并发 append 丢失和 traversal-shaped run id review RED；最终 focused、typecheck、`ci:offline` GREEN。
- Review：`Galileo` 发现 trace read-modify-write 未串行化、runId 路径不安全；按 run 串行 append，并在读写前拒绝非法 run id；复审无问题。
- 提交：`eb8bf033db9ffb993c137818e196c14c74e193f0`；修复 `c2f0615569371b260b6907430e658dc07c0af300`。
- 未使用 cold-start；人工修改：无。

## 2026-08-03 - FORMAL-007 - Task 7 确定性反馈

- implementer：`Popper`（`019fc842-6799-7881-a23e-17f0e365cf68`）。因 brief 引用 SPEC 9.6 severity mapping 而 `NEEDS_CONTEXT` 暂停；controller 提供映射后恢复。
- 范围：process sensor、classification、fingerprint、retry、no-progress。
- TDD：模块不存在 RED；timestamp text、Jest failed-test 提取、缺省 exitCode 形成 review RED；最终 branch review 发现 `invalid_action` 返回 stop、fingerprint 丢 reason/过度归一化、memory checkpoint 并发丢失；均先 RED 后修复。
- Review：`Feynman` 提出 fingerprint/Jest/exitCode 问题；`Carver` 提出 invalid action、fingerprint 和 checkpoint 三个 Important；`Mendel` 修复，`Kierkegaard` 复审无问题。
- 提交：`d7dfed052032dc183b06205f413f96d567c8bedd`；`e1b286c934915e601c2b87fa75222d90ff54e913`；`c68d4ec4e4c14b1ecb406c4b74add720fa42f55f`。
- 验证：memory/trace、feedback、typecheck、diff、`ci:offline`（67 pass/1 skip）通过。
- 残留说明：checkpoint 串行化仅限同一 `JsonMemoryStore` 实例；跨进程锁不属于 V0。
- 未使用 cold-start；人工修改：无。

## 2026-08-04 - INTEGRATION-002 - 合并 PR #2 并同步 Feedback

- 人工指令：使用 GitHub `merge` 合并 PR #2，再只通过普通 merge 将 `feature/feedback` 与新 `main` 同步。
- PR #2 预期 head `a90bf68f4408925f7dc2c34528994d92062593a3`；merge commit `813278fd2334d71e9458d518f0656996981849d7`。
- 本地 `main` fast-forward；`ci:offline` 70 pass/1 skip，工作树 clean。
- 使用 `git merge --no-ff origin/main` 同步 feedback；仅 `PLAN.md`、`AGENT_LOG.md` 语义冲突。不使用 rebase、cherry-pick、复制 governance 文件或 whole-file checkout。
- 人工明确授权冲突处理，并要求 PR #3 使用新 feedback head SHA。

## 2026-08-04 - INTEGRATION-003 - 合并 PR #3 与 Task 8 HarnessCore

- PR #3 使用 `merge`；预期 head `c7bfa27bf73b2e05080bd6dc81fc20786a622076`；merge commit `7bcd2848c0d8a4e0ae2db4abd1f366589f71baba`。
- 集成后 `main`：`ci:offline` 99 pass/1 skip，typecheck、diff check 通过，工作树 clean。
- 删除 feedback/governance 本地 worktree 和 branch；Windows 占用导致治理目录残留于磁盘，但 Git metadata 已移除；远端分支保留。
- 创建 `feature/integration`，baseline `7bcd2848...`；`npm.cmd ci` 与 `ci:offline` 通过。
- Task 8 implementer：`Curie`（`019fca6b-cd04-7b91-b953-4876f80abafa`）。范围：Core 编排、context、feedback reinjection、run guard、审批恢复/拒绝、fatal trace、`RunResult`。
- TDD：core 文件不存在 RED；terminal feedback 未经 `FeedbackEngine`、非 completed 缺 `finalMessage`、budget/retry 断言形成 review RED；最终 focused、full suite、typecheck、diff GREEN。
- Review：`Zeno` 提出 terminal feedback 中央化和 `finalMessage` 两个 Important，并指出 retry/elapsed/fake-clock 覆盖 gap；修复后复审无问题。
- 提交：`728ea216b64d5ba317caa7ce338862991bfc3b83`；修复 `5ea4415d55c0769b8088fc3bb87ed17bfbdd0656`。
- 验证：core+feedback 30 pass；full suite 110 pass/1 skip；typecheck、diff 通过。
- 未使用 cold-start；人工只授权 merge 处理，无直接编辑。

## 2026-08-04 - INTEGRATION-004 - Task 9 确定性机制 Demo

- implementer：`Meitner`（`019fca81-2810-7e31-a972-28c066180825`）。
- 范围：guardrail、feedback correction、no-progress、approval resume/reject 的离线 demo。
- TDD：`scenarios.ts` 不存在 RED；外部 CWD regression 因脚本从 `process.cwd()` 解析而 RED；改为从 `import.meta.url` 定位并增加 regression。
- reviewer：`Planck` 复审确认无新问题。
- 提交：`e53ca8e4dd894d41c2baac50a2ff95defef5de81`；修复 `6db286c0645a8981f61af542251867be5a4c5b40`。
- 验证：acceptance 6 pass；full suite 116 pass/1 skip；typecheck、diff 通过。
- 未使用 cold-start；人工修改：无。

## 2026-08-04 - INTEGRATION-005 - 最终分支审查修复

- reviewer `Arendt` 提出三个 Important：跨进程恢复未保存 ScriptedMock cursor；snapshot 可能重复执行动作或删除后续 snapshot；重复 governance deny 忽略 no-progress。
- fix implementer `Beauvoir`；提交 `8ac71bcf01dbafd0c0104d412f74c3b626081412`。
- focused 22 pass；typecheck；`ci:offline` 121 pass/1 skip。
- reviewer `Heisenberg` 确认原问题修复，但发现 stale approval retry 可执行同一 `runId` 下后续 pending action；提交 `73a1f16213a223b3a4b1507082d9a198e08effe0` 绑定 approval generation。
- targeted 20 pass；`ci:offline` 124 pass/1 skip；复审无新问题。
- 残留：硬崩溃在 claim 后不自动恢复；consume 前可能需人工清理 stale claim，consume 后不 replay，保持 at-most-once。
- 未使用 cold-start；无人工直接编辑。

## 2026-08-04 - REVIEWFIX-004 - PR #4 外部审查修复

- 人工指令：PR #4 保持 open，在 `feature/integration` 修复 Important；不 merge、不开始 Tasks 10–17。pre-fix head `ccf9af6a490a9045b743fa1421408a745ef56256`。
- 修复：独立 `run()` 重置 retry，而审批恢复还原 pending state；snapshot 包含无 secret runtime identity 并在 consume/execute 前校验；审批生命周期拆分为 claim/load/validate/restore/consume/dispatch-or-reject/status/continue/release；consume 前请求错误保留状态；重复、stale、runtime mismatch、store unavailable、restore failure 为 request-level，不写 fatal trace；demo 使用 `startDemoSession()`；公开 API 统一 `(runId, approvalId)`；approved no-progress 只写一个 terminal trace。
- review 路径：`Confucius` 因模型容量失败；`Darwin` 发现 consume 后 status 失败和 direct composition 路径不 canonical；`Ohm` 发现 consume 前 status 更新会破坏 pending；`Pasteur` 发现 rollback 方案问题；`Franklin` 发现相对 mock path 从 CWD 解析；最终 `Hegel` 无 Critical/Important。
- follow-up：status 在 consume 与 trace 后持久化；consume failure 标准化为 `approval_snapshot_unavailable` 并保留 pending/snapshot；existing path 使用 realpath；relative mock path 从 canonical workspace 解析。
- V0 权衡：硬崩溃不自动恢复，保持 at-most-once。
- TDD：缺 feedback engine/session 时 RED；status failure、symlink runtime identity 形成 scoped RED；最终 GREEN。
- 验证：core 27、snapshot 6、acceptance 6、feedback engine 2 pass；`ci:offline` 139 pass/1 skip；typecheck、diff 通过。
- 提交：`e9e752dd6adeef782c0af3d0c4df8dc2542e9e6e`。
- 外部 finding 由人工提供，无人工直接编辑。

## 2026-08-04 - REVIEWFIX-005 - PR #4 Terminal Approval 与 Runtime Identity

- 人工指令：保持 PR #4 open，修复两个 Important，不开始 delivery。
- 修复：terminal 后重复 approve/reject 返回 `approval_not_pending`；pending 但 snapshot 缺失返回 `approval_snapshot_unavailable`；请求级错误不写 fatal、不返回随机 traceId、不执行工具；runtime identity 增加 retry policy、canonical memory/trace、OpenAI-compatible `credentialRef`；等价相对/symlink path identity 相同。
- TDD：core 7 个预期失败 RED；修复后 35 pass。
- V0 崩溃权衡再次记录。
- reviewer `Lovelace` 无 Critical/Important；修复一个文档顺序 Minor。
- 最终验证：core 35、snapshot 6、feedback engine 2、acceptance 6；`ci:offline` 147 pass/1 skip；typecheck、diff 通过。
- 提交：`43257b595607db3425ae5da641511712d86dbd7b`。
- 外部 finding 由人工提供，无人工直接编辑。

## 2026-08-04 - DOCS-ONLY - PR #4 崩溃权衡说明

- 人工指令：代码审查无新 Critical/Important，只补充 docs-only 权衡后进入 merge gate。
- 修改 `SPEC.md`、`PLAN.md`、`AGENT_LOG.md` 与 PR 描述。
- 记录：普通异常/request error 通过 catch 释放 claim；硬进程终止无法 cleanup；consume 前保留 snapshot/pending 但可能需人工清理 claim；consume 后不自动 replay；lease/TTL/PID/stale recovery 不属于 V0。
- `git diff --check` 通过，仅三份文档修改。
- 提交：`a3312aeaa432ad2150dfe0c00b1d969f4ab66488`。

## 2026-08-04 - Task 10 - 实验性 OpenAI-Compatible Provider

- worktree `feature/delivery`，路径 `D:\Dev\Study\AI4SE\Projects\NJU-AgentHarness\.worktrees\feature-delivery`；baseline `30b08d8a48b0c1748b2e2712ab07c907e0abdd2c`。
- implementer：`Rawls`（`019fcbb1-3b67-7e50-a3f7-445c02a235c3`）。
- 范围：注入 mock transport 的实验性 Provider、单轮非流式转换、`LlmOutput`、固定 timeout 和标准化错误。
- TDD：模块不存在 RED；6 focused GREEN。
- reviewer `Ampere` 发现 secret-leak 测试未注入含 credential failure；补充 HTTP/transport fixture、标准化错误、fake timer、missing message/action；`Halley` 复审无问题。
- 验证：focused 6、full suite 153 pass/1 skip、typecheck、diff 通过。
- 提交：`dc6e53e67a9eee323bab4b02e73d87b2317192e3`；`ad09b8bc21b4a233054344e50be218cee502b98e`。
- 人工修改：无。

## 2026-08-04 - Task 11 - CredentialStore 与首次运行流程

- baseline `4961e594e4e22958ee5936c3115678d7e6142c8e`；implementer `Plato`（`019fcbc7-6012-7c51-914a-746d98ffc122`）。
- 范围：store、lazy keychain、env/`.env` fallback、首次运行 helper。
- TDD：模块不存在 RED；初始 focused/`ci:offline` GREEN（159 pass/1 skip）。
- reviewer `Goodall` 提出三个 Important：keychain failure 不 fallback；lazy-load 只测试注入 loader；status 暴露来源。
- 修复：keychain load/read 失败继续 env/`.env`；默认 mock-only 测试若 import/init keytar 即失败；公开 status 只给 present/missing。
- `Pascal` 复审无问题；最终 focused 8、`ci:offline` 161 pass/1 skip、typecheck、diff 通过。
- 提交：`4be2d88cf497987db5ef5994128285a8a2d4f8e5`；`d94d82dc8636ec4ca419d92e5e3677673db650a1`。
- 人工修改：无。

## 2026-08-04 - Task 12 - 可用 CLI

- baseline `14d796be25de203a938db24a311acd63d319b609`；implementer `Cicero`（`019fcbd8-30bb-7772-a30c-0f5f3dbcb683`）。
- 范围：所有 Commander 命令、退出码、真实模块 wiring 与测试 seam。
- TDD：CLI 不存在 RED；初始 9 pass/build server GREEN。
- reviewer `Boyle`：未知命令 exit 0、credential error 可回显 secret、help 作为失败、覆盖不足；修复未知命令 exit 2、generic error、help 0、补充 status/clear/provider/hidden prompt。
- `Banach` 发现 `--` 后 positional `--help` 可强制 exit 0；移除 raw argv help 检测，并增加 `run --config missing-config.json -- --help` 保持 exit 2 regression。
- `Poincare` 复审无问题。
- 验证：CLI 14 pass、build server、full suite 175 pass/1 skip、diff 通过。
- 提交：`b3f8f9b083b6c4767199f2a317ef46ab292c0a6b`；`ff6bcef63e6c06838a31aba48b6bba608d45b809`；`340b1aff2766e6f3d03b9e46c1a6e149b8f52b5d`。
- 人工修改：无。

## 2026-08-04 - Task 13 - Fastify Web API

- baseline `fafe29f38f8456b5e488e7677dfb7d3f79d73ba9`；implementer `Erdos`（`019fcbef-e8f0-7a61-93d0-9d4fcd41de15`）。
- 范围：`createServer()`、health、scenario、demo、trace、approve/reject、public input rejection、static `dist/web`、`start.ts`。
- TDD：server 不存在 RED；初始 12 pass/build server GREEN。
- reviewer `Kepler`：结构化审批错误被隐藏为 HTTP 500；意外提交 `.superpowers/sdd/PLAN/task-13-report.md`。
- 修复：稳定 public error code + 409/503；正常 commit 删除误跟踪 scratch，保留本地 ignored report。
- `Socrates` 复审无问题。
- 验证：web 14 pass、build server、`ci:offline` 189 pass/1 skip、diff 通过。
- 提交：`1d4854fab5cccd012814a9ea3917be5f93748178`、`1c962b5`、`5634b606f837e5990dd42773ef3dbf42d1fc2641`。
- 人工修改：无。

## 2026-08-04 - Task 14 - React WebUI

- baseline `e68607ef0c951cf7efaf29aa5d3a9d051c1da271`；implementer `Linnaeus`（`019fcc04-f165-7773-a85f-2b51cd2f4cfe`）。
- 范围：Vite React entry、单操作屏、scenario、run、trace、feedback、stop reason、pending controls。
- TDD：App 不存在 RED；focused/build/typecheck GREEN。
- reviewer `Descartes`：审批请求进行中控件仍启用；测试未点击 approve/reject 或验证 API/刷新状态。
- 修复：任一审批请求 in-flight 时禁用两控件；RTL 点击并断言 `approvalId` payload 与刷新状态/trace。
- `Kuhn` 复审无问题。
- 验证：WebUI 3 pass、build web（已知非失败 outDir warning）、typecheck、full suite 192 pass/1 skip、diff 通过。
- 提交：`3cca93e32bca75d39ced4edb8fd4a7f3101a0936`、`fdace666c7f9522288a44a6a17e244f0e03fa214`。
- 人工修改：无。

## 2026-08-04 - Task 15 - Windows 单文件 Binary

- baseline `a27d1e19769d3f4f337ba09bc9ede99357c5d759`；implementer `Dalton`（`019fcc18-3bce-7731-8a9c-7672fd592ea4`）。
- 范围：`@yao-pkg/pkg`、`node22-win-x64`、输出 exe、keytar native asset、demo assets、Windows CI smoke。
- TDD：build script 不存在 RED；未包含 mock JSON 时 binary demo smoke RED；最终打包、`--version`、guardrail smoke GREEN。
- reviewer `Dirac`：native addon 测试匹配注释而非真实 `pkg.assets`；改为解析 `package.json` 并断言 keytar `.node`。
- `Lorentz` 复审无问题。
- 验证：packaging 3、credential 8、typecheck、full suite 195 pass/1 skip、binary build；`--version` exit 0，guardrail exit 4。
- 环境限制：宿主 Windows keychain logon-session error 阻止 credential lifecycle smoke，且 binary 外也可复现，判定为环境问题；未来 interactive Windows CI 应执行。
- 提交：`066c1890e69c80dbac938f443a1729b1e2af1cc1`、`e2a5347a64a45e1afd2dbc21449fd66d31e3c8bb`。
- 人工修改：无。

## 2026-08-04 - Task 16 - Docker 与 Render 路径

- baseline `9e163b77d1f4f5e1aa18a382c6d77cab3f8053f5`；implementer `Pauli`（`019fcc3a-1a51-70c2-8c66-7576f61bd261`）。
- 范围：Docker source build、`$PORT` Web service、`MOCK_ONLY=true`、`render.yaml`、smoke script、README。
- TDD：文件不存在 RED；新增后 packaging GREEN。
- reviewer `Ptolemy`：`COPY . .` 缺 `.dockerignore`，可能复制 secret、host dependency、trace/state、artifact；另建议 bounded readiness 和精确 200。
- 修复：`.dockerignore` 排除 Git、node_modules、`.env*`、credential/key/cert、`.harness`、trace/build/artifact、tool cache；smoke 使用 30 次有界 readiness 和精确 `/healthz` 200。
- `Euler` 复审无问题。
- 验证：packaging 4、Web 18、build、typecheck 通过；本地无 Docker/POSIX `sh`，未运行 runtime smoke，留给 Task 17。
- 提交：`9e4a5be73de15c42329730bfede6dcca98810905`、`bb73fc4fed7a70be96c5c693e67b536b264d2ec9`。
- 接受说明：可日后扩展 `.p12`/`.pfx`，V0 不要求。
- 人工修改：无。

## 2026-08-04 - Task 17 - 双 CI 与最终交付门禁

- baseline `9181964`；范围：GitHub Actions、NJU GitLab、README 交付章节、证据占位、reflection 骨架、deterministic demo CI script、最终门禁。
- TDD：缺 CI、证据、reflection 和 README 章节时 6 个预期失败；补充后 6 pass。
- 实现：Actions 运行 `npm ci`、`ci:offline`、demo、Docker、Windows binary/smoke/artifact；GitLab 包含 `unit-test` 并调用相同脚本；外部 URL 明确标 pending，不虚构；`REFLECTION.md` 只建骨架，正文由学生写；Vitest 禁用 file parallelism 保证 command-timeout 稳定。
- 验证：CI/docs 6、demo、build、`ci:offline` 205 pass/1 skip、binary build；binary version exit 0，guardrail exit 4；宿主无 Docker。
- reviewer `Bernoulli`：Windows smoke 未检查 `--version`/config exit code，后续预期非零可能掩盖失败。
- 修复：增加 `$LASTEXITCODE` RED/检查，明确所有 smoke exit；加入 GitLab DinD 变量（后续真实环境修订移除）；README 说明退出码。
- 提交：`fae9940939c24ce5c2c04837bd4c180d9fd7fce8`、`0e7e35d095bff29e90d7a7dfbdb2e3805d99a1b8`。
- 最终 reviewer `Avicenna`：CLI 只给 Provider secret，未给 `JsonTraceStore`，LLM 回显 secret 可落盘。
- 修复波次：
  - `f7dea6ef2c60d95291490352da15a15b5c299248`：CLI composition 将同一 secret 传给 trace store，覆盖 raw/message/action。
  - `Newton` 发现 memory/snapshot 仍可泄漏；`52c2433952ce995dbb7ad76684c5031087e1bf8d` 扩展脱敏。
  - `Jason` 发现 CLI `RunResult` 仍可打印 secret，snapshot test 未证明 model-controlled leak；`df6e60099e9fa16385b3065015141137a090eb3c` 修复输出并增强测试。
  - `Averroes` 发现 approval record 泄漏且 field-name redaction 误删非 secret `credentialRef`；`dbf55e71d9d0d834694c85c64e2247ea700ab34f` 修复。
- 每轮 focused tests、typecheck、diff 均通过；人工修改：无。

## 2026-08-04 - Delivery Pre-PR Review Fix

- baseline `ea143945c98fdd5e140939afead3640a1d2a331b`；最终 pre-PR review-fix。
- 核对完整 SHA：`f7dea6e...`、`52c2433...`、`df6e600...`、`dbf55e7...`。
- RED：Provider timeout 未传/abort `AbortSignal`；默认 transport 将非 JSON HTTP 500 误判为 transport failure；含 secret 的 pending 可执行状态被持久化为 redacted command。
- 修复：request 携带 signal，Provider 每次调用拥有 `AbortController`；fetch 安全读取 text、容忍非 JSON error、保留 HTTP status；含已配置 secret 的 pending executable state 在 approval/snapshot 持久化前 fail closed，不存或执行 `[REDACTED]` 替代 action；保留 `credentialRef`。
- focused 验证：Provider 6、CLI 18、snapshot 8、core 35、trace/memory 10、typecheck 全通过。
- 提交：`f66325439eeb6e72a574c6b23c6713a07ad28831`。
- reviewer `Gauss`：secret 只出现在 snapshot context 时，approval record 可能先保存后 snapshot 失败。
- 修复：先保存/验证 snapshot，再写 approval；后续 approval 持久化失败时删除 snapshot。提交 `5ed0d2e416d741882fb5f6fbae232b251d7b1496`。
- full-suite 稳定性：曾因慢 jsdom worker 饥饿导致一次失败；CI test RED 后设置 `maxWorkers: 1`，保留 `fileParallelism: false`；`ci:offline` 212 pass/1 skip。
- 人工修改：无。

## 2026-08-05 — DELIVERY-001 — 最终交付门禁：移除 GitLab DinD 与契约同步

- 触发 skill：`superpowers:executing-plans`、`superpowers:brainstorming`。
- 仓库：`feature/delivery` at `b7102c9`；范围 Phase 1A–1F，Render 由人工操作。

### Phase 1A：现状审计

- 分支 clean；远端为 GitHub `Dufunare/NJU-AgentHarness` 和 NJU GitLab `Funare/nju-agentharness`；环境无 `gh`，PR 操作手动。
- `ae2a74f` 已从 `.gitlab-ci.yml` 移除 Docker job；CI test 已断言无 `docker:27-dind`/`DOCKER_HOST`。
- 已同步：`.github/workflows/ci.yml`、CI tests、Docker tests、README test、Dockerfile、render config。
- 需修复：GitLab 仍有未使用 `package` stage；SPEC §15 仍称 GitLab 构建 Docker；PLAN/SPEC_PROCESS/AGENT_LOG 缺决策记录；README 未明确平台职责；CI evidence 尚 pending。

### Phase 1B：已应用修复

1. `.gitlab-ci.yml` 仅保留 `test` stage 和 `unit-test`：`npm ci`、`npm run ci:offline`、`npm run demo:deterministic`。
2. SPEC §15 改为 GitHub 覆盖 Docker/Windows/artifact，两个平台共同运行离线测试和 demo。
3. PLAN 记录 DinD 因共享 runner 无 privileged、mount permission denied 的根因和人工收缩范围决策。
4. SPEC_PROCESS 记录真实环境驱动的后 SPEC 修订，并明确不是掩盖失败。
5. README 明确平台职责并补充 credential CLI。
6. `docs/verification/ci.md` 更新 GitLab 当前状态。

### 验证与当时剩余

- CI、README、Docker tests 已与新现实一致。
- 当时剩余：Render `/healthz`/demo；学生 Reflection 正文；真实 Render URL 的最终证据提交；最终匹配的双 CI。
- 本阶段无人工直接编辑。

## 2026-08-05 — DELIVERY-002 — Render 证据与评审指南

- 触发 skill：`brainstorming`、`executing-plans`。
- 分支 `docs/render-evidence`，来自 `main` 的 `5ff9b45`。
- 范围：课程审计、Render 验证、示例配置修复、README 评审指南、设计/测试同步、验证、提交/PR。

### Part 1：课程要求审计

- 阅读两份课程 reference。
- 创建 `docs/verification/final-checklist.md`，当时记录 28 项矩阵：26/28 PASS、1 PARTIAL（GitLab pipeline URL）、1 PENDING（Reflection 正文）。

### Part 2：Render 公网 WebUI 验证

- 对 `https://nju-agentharness-demo.onrender.com/` 执行 14 项 API 测试：`/`、`/healthz`、`/api/scenarios`、四个场景、approve/reject、六种非法输入，结果分别为预期 HTTP 200/400。
- guardrail 2 轮；feedback correction 4 轮；no-progress 2 轮；approve/reject 保持同一 runId/traceId，批准只执行一次，拒绝不执行。
- 写入 `docs/verification/render.md`；当时 deploy SHA 仍需人工从 Dashboard 读取。

### Part 3：示例配置修复

- 缺陷：`harness.config.example.json` 引用不存在的 `examples/mock-script.json`。
- 修复：创建两轮 `examples/mock-scripts/basic-run.json`，读取 README 后完成；更新配置路径。
- TDD：增加脚本存在和完整 `harness run` 两项测试；13 tests GREEN。

### Part 4–6：README、设计与测试同步

- README 增加公网 URL、5 分钟验收、10 条 CLI 命令、退出码、demo 表、16 个配置字段、Provider 示例、WebUI API/安全/免费实例、Actions artifact、分组许可证。
- SPEC、PLAN、SPEC_PROCESS、AGENT_LOG、CI evidence 同步；新增 Render/checklist。
- `tests/docs/readme.test.ts` 改为验证真实 URL、quick start、证据文件、CLI/demo/API/artifact/security，不再使用全局 placeholder。

### Part 7：验证

- README、CI、Docker tests PASS；typecheck、`ci:offline`（23 files，214+ tests）、demo、build、binary build、diff check PASS。
- Binary 为 PE32+、76+ MB，记录 SHA-256。
- 当时剩余：学生 Reflection 正文，以及证据提交后的最终双 CI。
- 本阶段无人工直接编辑。

## 2026-08-05 — DELIVERY-003 / FINAL-EVIDENCE — 最终证据核对与收口

- 触发 skill：`using-git-worktrees`、`test-driven-development`、`verification-before-completion`、`requesting-code-review`、`finishing-a-development-branch`。
- 分支 `docs/final-evidence`，来自 `origin/main` 的 `07e7976...`。
- 候选提交：`07e7976942f54db3e0206bde6c1608474b9e92d9`。

### 证据验证

- GitHub Actions run #30994601454：通过 API 验证 conclusion success、main、head SHA `07e7976...`；三个 job 全部 PASS。
- NJU GitLab pipeline #317991：学生在已登录 UI 中人工确认 URL 和 PASS；`unit-test` PASS；git refs 确认 `origin/main` = `nju/main` = `07e7976...`。
- GitHub Release 1.0：通过 API 验证非 draft/prerelease、target main；下载资产 `nju-agent-harness-win-x64.exe`，76,950,832 bytes，SHA-256 `B23EA583...`，PE32+ x86-64。
- Render：health 200、四场景；deploy SHA `07e7976...` 由 Dashboard 人工确认。

### TDD：`finalEvidence.test.ts`

- RED：文档更新前 26 项断言中 18 项失败，包括 checklist 缺完整 SHA、ci.md 断言使用旧 label。
- 修复：写入完整 SHA，更新 README test 对新 heading/URL 的检查。
- GREEN：26/26 PASS。

### 文档修复

- `ci.md` 围绕单一运行时验证候选重构，移除陈旧分支证据和旧 SHA，填入真实证据。
- `render.md` 填入 deploy SHA、main、live 并移除 pending。
- `final-checklist.md` 更新 PR 数、CI URL、Release asset、Render SHA；仅 Reflection 正文 pending。
- README 增加评审/提交链接，修正 `provider check`、扁平 `llm` 字段、`credentialRef` 精确 key，优先 Release 1.0。
- PLAN、SPEC_PROCESS、AGENT_LOG 增加收口；SPEC 修正扁平配置 schema。

### 最终验证与剩余

- `npm test`：24 files、238 tests PASS。
- `npm run ci:offline`、`npm run demo:deterministic`、`npm run build`、`npm run build:binary`、`git diff --check` 全部 PASS。
- 剩余：学生本人撰写 1500–2500 中文字 `REFLECTION.md`；提交后确认最新 GitHub Actions 与 NJU GitLab `unit-test` PASS；上传课程平台。

### 经验

- Windows 跨平台路径应使用 `fileURLToPath()`，`new URL().pathname` 会产生双盘符。
- 需要完整 Harness 测试的 CLI 场景中，程序化 `createCli()` 比 `execSync` 更稳健。
- 证据文档应围绕一个运行时验证候选提交组织，而不是累积历史 run。
- 对 GitLab UI、Render Dashboard 等人工确认证据，必须明确区分其来源与 API/git ref 等 agent 验证证据。