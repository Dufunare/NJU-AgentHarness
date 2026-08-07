# SPEC_PROCESS

本文记录项目 SPEC 与 PLAN 如何通过 Superpowers brainstorming 和 planning 流程生成、审查与修订。

## 来源材料

- `docs/reference/general demand.md`
- `docs/reference/AI4SE_Final_Project_A_Coding_Agent_Harness.md`
- `docs/reference/Agent 的一生 · 一段伪代码看懂全过程.html`

## 初始理解

本项目是 AI4SE 期末项目 A：Coding Agent Harness。完整要求由课程通用要求与 Harness 专项要求共同组成。

V0 必须足够小，以便完成高质量确定性测试；同时也必须足够完整，能够展示真实 Harness：

- 自主实现 agent 主循环，而不是封装现成 agent 框架。
- 可注入 LLM 抽象和 Scripted Mock LLM。
- 面向编码操作的工具分发。
- 以确定性反馈闭环作为主要贡献。
- 最小治理、记忆和声明式配置。
- CLI、轻量 WebUI、二进制构建与 Docker 启动路径。

## Brainstorming 记录

### Iteration 1 — 冻结范围

人工决策：将 V0 冻结为满足课程交付的最小 Harness，以反馈闭环为重点，完整 Agent OS 能力不在范围内。

agent 是否接受：是。

理由：课程重视在移除真实 LLM 后仍可测试的工程机制。聚焦反馈闭环的 Harness 比宽而浅的 agent 平台更符合这一目标。

### Iteration 2 — 仓库初始化

观察：Git 仓库已存在于 `main`，并已配置 `origin/main`。

决策：不执行 `git init`，只记录现有初始化状态。

理由：重复初始化没有必要，且用户要求避免不可逆操作。

### Iteration 3 — 注册参考材料

观察：来源材料已位于 `Docs/reference/`。

决策：将目录规范为 `docs/reference/`。

理由：用户明确要求使用 `docs/reference/`；该操作只统一命名，不改变文件内容。

### Iteration 4 — 技术栈

问题：V0 是否使用 TypeScript / Node.js？

人工回答：可以使用 TypeScript / Node.js。

决策：将 TypeScript / Node.js 作为 V0 计划技术栈。

理由：同一语言可覆盖 Harness core、CLI、轻量 WebUI、Scripted Mock LLM 测试、JSON 声明式配置、二进制打包和 Docker 启动，不会扩大实现面。

### Iteration 5 — LLM Provider 边界

问题：V0 对真实 LLM 集成应提出什么要求？

人工回答：`ScriptedMockLLM` 是确定性运行基线。所有核心机制、自动化测试和机制 demo 必须避免网络与真实模型。可以提供实验性 OpenAI-compatible Provider，但仅用于证明 LLM 抽象能连接真实供应商。

决策：V0 采用 mock-first、CI-offline。OpenAI-compatible Provider 保持轻量：单轮非流式请求、固定 timeout、基础错误标准化；不包含生产级 retry、rate limiting、streaming 或多 Provider 兼容。

理由：既保证移除真实 LLM 后机制仍可确定性测试，也证明抽象并非只能使用 mock。

### Iteration 6 — 轻量 WebUI 边界

问题：V0 中要求的 WebUI 应承担多少功能？

人工回答：采用推荐的本地观察与 demo 界面。

决策：V0 WebUI 主要在本地运行，用于观察 mock Harness 运行；显示轮次轨迹、动作、工具结果、反馈分类、停止原因和待审批状态。它可以启动一个 scripted demo，但不发展为完整项目管理界面。

理由：UI 要求是真实存在的，但项目评分深度主要来自确定性 Harness 行为。轻量可观测界面能展示机制，又不与核心机制争夺实现资源。

### Iteration 7 — 方案选择

提出的方案：

- 反馈闭环优先的最小模块化 Harness。
- CLI 优先、WebUI 读取轨迹文件的 Harness。
- WebUI 驱动的 Harness demo。

人工回答：确认采用反馈闭环优先的最小模块化 Harness。

人工修改：吸收 CLI-first 方案的一项特征。CLI 仍是主要开发和测试入口；WebUI 是基于同一 core API 的轻量可视化外壳，而不是轨迹文件读取器。

决策：V0 使用与 UI 无关的 core Harness API，由 CLI、WebUI、测试和 scripted mechanism demo 共同调用。

理由：这样既保持反馈闭环机制居于中心，也保证 WebUI 展示真实运行路径，而不是回放过期产物。

### Iteration 8 — 架构边界批准

提交的设计章节：TypeScript / Node.js 单仓库与 UI 无关的 `HarnessCore`；CLI、WebUI、测试和机制 demo 使用相同 core API。核心模块包括 `core`、`llm`、`tools`、`governance`、`feedback`、`memory`、`config`、`trace`、`cli`、`webui`。

人工回答：确认。

决策：架构和模块边界章节获准写入 `SPEC.md`。

### Iteration 9 — 核心数据流与反馈批准

提交的设计章节：从配置和上下文组装开始，经过 LLM 决策、治理、工具执行、反馈分类、上下文再注入、轨迹记录与停止条件的运行流程。

人工回答：确认。

决策：核心数据流和反馈闭环章节获准写入 `SPEC.md`。

### Iteration 10 — 治理批准与细化

提交的设计章节：治理、安全和审批状态。最初描述中，治理对允许、拒绝、待审批、timeout 和预算耗尽产生结构化结果。

人工回答：确认，但要求细化。

人工细化：Governance 只执行策略判断和状态转换，不执行工具，也不依赖 LLM。所有治理结果必须表示为结构化 `GovernanceDecision`，并写入 trace，作为 CLI、WebUI 和测试共同使用的唯一来源。

决策：治理章节在纳入人工细化后获准写入 `SPEC.md`。

### Iteration 11 — 配置、记忆、接口与交付批准

提交的设计章节：配置、记忆、CLI、WebUI、机制 demo、二进制构建、Docker、CI 和未来工作边界。

人工回答：要求给出确认版，并批准确认版。

人工细化：

- `harness.config.json` 是声明式项目配置文件。
- 配置包含 workspace root、启用工具、命令 timeout、最大轮数、反馈重试策略、审批策略、LLM Provider 类型、mock 脚本路径和实验性真实 Provider 配置引用。
- 配置 schema 在进入 agent 主循环前校验。
- Memory 仅使用本地 JSON，包含 `project_notes` 与 `checkpoints`，按固定顺序注入上下文。
- CLI 是主要开发和测试入口：`run`、`demo`、`trace`、`config validate`、`provider check`。
- 机制 demo 以 CLI 为主，覆盖护栏拦截、反馈驱动修正、无进展终止和主要反馈机制。
- WebUI 是同一 `HarnessCore` API 上的本地轻量外壳，没有独立业务逻辑。
- 二进制交付最初优先提供目标平台可运行产物；后续 SPEC/PLAN 一致性修订将其升级为经过测试的单文件 Windows x64 可执行程序。
- Docker 提供从零启动 CLI/WebUI 的路径。
- CI 只运行 Mock LLM 离线测试和构建检查，不调用真实 LLM API。
- 将原先“超出范围附录”的表达改为 V0 `Scope Boundary`：MCP、Skill、多 agent、并行调度、向量记忆、复杂 RAG、跨项目全局 registry、完整 Agent OS 和生产级真实 Provider 管理均不属于 V0。

决策：配置、记忆、接口、WebUI、分发、CI 和范围边界章节获准写入 `SPEC.md`。

### Iteration 12 — 测试与验收批准

提交的设计章节：确定性单元测试、集成测试、使用 mock HTTP transport 的 Provider 测试、CLI 机制 demo、WebUI 验证、客观验收标准和 SPEC 写作规则。

人工回答：确认，但要求调整措辞。

人工细化：在 `SPEC.md` 中将非目标验收边界表述为“Non-goals 中列出的能力不会作为 V0 验收条件”。

决策：测试、验收和 SPEC 写作章节获准写入 `SPEC.md`。

## 已采纳的 AI 建议

- 将反馈闭环作为 V0 主要贡献，其余维度保持最小但完整。
- 将 MCP、Skill、多 agent 编排、向量记忆、复杂 RAG 和完整 Agent OS 设为 V0 非目标。
- 将 Scripted Mock LLM 作为一等验收机制，而不是事后补充。

## 被拒绝或延期的 AI 建议

- 设计批准前不创建实现脚手架。
- `SPEC.md` 审查并批准前不生成实施计划。
- 当时尚无必须通过视觉方案解决的设计问题，因此未提供视觉伴随材料。

## Brainstorming 问题状态

问题 1 已解决：批准 TypeScript / Node.js。

问题 2 已解决：ScriptedMockLLM 是确定性基线；OpenAI-compatible Provider 为实验性能力，通过 mock HTTP transport 测试。

问题 3 已解决：WebUI 仅作为本地观察与机制 demo 界面。

## Brainstorming 技能反思

### 做得好的地方

`superpowers:brainstorming` 在本项目中最有价值的地方，是它强制把“先做什么、不做什么”放在编码之前确认。项目最初很容易自然扩张到 MCP、Skill、多 agent、并行调度、复杂记忆甚至 Agent OS，但 brainstorming 通过连续的范围问题，把 V0 收敛为以反馈闭环为主要贡献、其余维度保持最小但完整的 Coding Agent Harness。这一过程直接降低了 scope creep，也让后续 SPEC、PLAN 和验收标准围绕同一个中心展开。

第二个优点是它适合处理高影响、跨模块的架构决策。技术栈、`ScriptedMockLLM` 与真实 Provider 的边界、WebUI 的职责、Governance 是否执行工具等问题，如果直接进入实现，很容易在不同 Task 中形成互相矛盾的假设。通过 brainstorming 逐项确认后，这些决定被写进 SPEC，再由 PLAN 转成可测试任务，减少了实现阶段反复推翻基础接口的成本。

第三个优点是它和后续 cold-start validation 形成了互补。brainstorming 负责把需求从模糊目标收敛为明确设计，而冷启动负责验证这些设计是否真的足够清楚。冷启动后来暴露出的 `memory`/`trace` 默认路径、runtime symbol 归属、typecheck 范围等问题说明：brainstorming 并不能一次消除所有歧义，但它提供了一个足够稳定的起点，让后续验证可以针对具体契约而不是重新讨论整个方向。

### 让我不满的地方

首先，流程成本偏高。一次只解决一个高影响问题有助于避免误解，但在需求已经较明确时，仍然把相邻问题拆成多轮确认，会产生明显的交互开销。对课程项目这种时间有限、边界相对清楚的任务，更合适的做法应该是只对真正会阻塞架构或扩大范围的问题使用完整 brainstorming，而不是把所有设计细节都走同样重的确认流程。

其次，brainstorming 能推动决策，却不会自动保证过程证据的质量。早期讨论最后主要保存成了结构化 Iteration 记录，而没有同步保存完整的原始逐字对话；到最终审计时才发现课程要求还希望看到关键对话节选。这说明“完成了 brainstorming”和“留下了可审计的 brainstorming 证据”是两件事。以后每完成一个关键决策，我会同时保存最小的 human/agent 对话摘录、最终决策和影响，而不是只保留总结。

第三，brainstorming 对实施级歧义的发现能力有限。它能够很好地处理“系统应该是什么”，但不一定能提前发现“Task 到底应该由哪个文件负责”“默认路径基于 workspace 还是 config file”“测试是否真的进入 typecheck”这类实现契约问题。本项目真正暴露这些问题的是 cold-start 和后续 review。因此，我不会把 brainstorming 的设计确认视为 SPEC 已经完备的证明，而会把 cold-start、TDD 和独立 review 继续作为必要的第二层验证。

最后，AI 在 brainstorming 中仍然有把系统设计得更完整、更通用的倾向。如果缺少人工主动裁剪，很容易把合理的未来能力变成当前版本的负担。本项目最终能保持 V0 范围，是因为人工持续拒绝或延期 MCP、Skill、多 agent、向量记忆、复杂 RAG 和完整 Agent OS 等建议。因此我认为 brainstorming 的价值并不是“让 AI 替我决定架构”，而是提供一个结构化的对照面，让我更清楚地做取舍并留下理由。

### 下次会怎么改

如果重新做一次，我仍会保留 brainstorming，但会把它压缩为三个原则：只讨论会改变架构或验收的阻塞性问题；每轮确认后立即把决定转成可测试的 SPEC/PLAN 条目；同时保存最小原始对话摘录。设计确认后尽早进行 cold-start，而不是继续用更多讨论替代真实验证。这样可以保留 brainstorming 在范围控制和决策澄清上的价值，同时降低形式化流程带来的额外成本。

## 计划中的 SPEC 自审清单

- 最终 `SPEC.md` 不含占位符。
- 不含模糊验收标准。
- 不在叙述中隐藏未解决选择。
- 不把 MCP、Skills、多 agent、向量记忆、复杂 RAG 或完整 Agent OS 设为 V0 要求。
- 每个核心机制都必须使用 Scripted Mock LLM 在无网络时测试。

## 审查修订记录

### Revision 1 — 阻塞性审查项

人工审查决策：不确认第一版 `SPEC.md`；修订后才能进入 `writing-plans`。

已采纳修改：

- 增加具体凭据管理：`CredentialStore`、OS keychain adapter、environment fallback、`.env` 开发回退，以及隐藏 set、status、update、clear 流程。
- 配置只能保存 `credentialRef`，不得保存原始 key。
- WebUI 仍保持轻量，但必须支持课程验收期间的公网 mock-only 部署。
- 增加最小审批闭环：`approve <run-id>`、`reject <run-id>`、`approvePendingAction()`、`rejectPendingAction()`。
- 将 `GovernanceDecision.kind` 限定为 `allow`、`deny`、`requires_approval`。
- 将命令 timeout 移至 `ToolResult.status = timeout` 和反馈 classification。
- 将运行预算退出移至 `RunStopReason.max_rounds` 与 `RunStopReason.wall_clock_budget_exceeded`。
- 明确测试通过只是反馈；完成需要后续显式 `done`。
- 要求 `ScriptedMockLLM` 使用输入断言，使反馈再注入被测试而不是被假定。
- 增加性能、安全、易用性和可观测性的 NFR。
- 增加具体技术选型与目标：Node.js 22 LTS、TypeScript strict、Vitest、Zod、Commander、Fastify、Vite/React、Open Design UI guidance、Windows x64 原生产物、Linux x64 容器和 mock-only 公网 WebUI。
- 增加 GitHub Actions 与 GitLab CI 双 CI 要求，包括 GitLab `unit-test`。
- 使用英文重写 non-goal 验收措辞。
- 明确 fingerprint 稳定性、raw response 脱敏、受保护 `.harness/` 状态和 README 最终内容要求。

修订后自审：

- 治理决策已与工具 timeout、运行预算 stop reason 分离。
- 明确 pass feedback 后仍需显式 `done`。
- `ScriptedMockLLM` 在预期反馈未出现在上下文时会失败。
- 已包含具体 NFR、技术选型、部署目标、CI 目标和凭据流程。
- 本轮修订期间未创建 Harness 实现代码。

### Revision 2 — 最终审查修复

人工审查决策：正式确认前仍有三个小问题。

已采纳修改：

- 将 `invalid_action` 视为可再注入反馈，而非直接 stop reason；从 `RunStopReason` 中移除。
- 增加首次运行凭据引导：交互式流程通过 `CredentialStore` 隐藏输入；非交互流程在 LLM 调用前失败并显示安全设置命令。
- 加固公网 mock-only WebUI：只允许预定义场景、使用隔离一次性工作区、不注册真实 Provider、不存在用户可达外部网络调用路径、使用命令 allowlist，并拒绝任意脚本、路径、命令和上传仓库。
- 修改打包措辞：具体工具由 `PLAN.md` 选择；SPEC 层要求仍是经过测试的 Windows x64 可运行产物。

## PLAN 生成

人工决策：修订后的 `SPEC.md` 已批准。

动作：使用 `superpowers:writing-plans` 生成 `PLAN.md`。

计划摘要：

- 初版包含 16 个 TDD Task。
- 每个 Task 列出文件、接口、失败测试、验证命令和提交命令。
- 计划保持 V0 非目标，并在实现前停止。
- 在任何 Harness 实现开始前，冷启动验证仍是下一项必须完成的流程门禁。

## SPEC/PLAN 一致性修订

人工审查决策：多数 PLAN 问题属于实施计划质量问题，但少数 SPEC 字段和验收条件需要小幅修订。

已采纳的 SPEC 修改：

- 在必需配置中增加 `testCommand` 与 `outputLimits`。
- 将 `run_tests` 定义为显式工具动作，只执行 `config.testCommand`。
- 将经过测试的单文件 Windows x64 可执行程序设为主要分发。
- 将 Docker 定义为从源码构建的附加 Linux 运行与 Render 部署路径。
- 增加 `REFLECTION.md`、最终 CI/CD PASS、CI/CD 证据、公网 WebUI URL 和依赖/许可证文档等最终交付验收项。
- 用代码可测试的 public-demo 限制替换基础设施层面的出站网络措辞。
- 增加正式 `RunResult` 数据模型。

已采纳的 PLAN 修改：

- 将冷启动验证移到正式 Task 1 之前。
- 将计划重组为 13 个以机制为中心的实施任务。
- 要求 CLI、demo、WebUI、Docker 和 CI 检查使用真实共享 core 行为，而不是声明名称或固定字符串。
- 在任务级加入 `testCommand`、`outputLimits`、`ProcessResultSensor`、稳定 no-progress fingerprint、受保护 `.harness/`、symlink 逃逸、凭据回退、public-demo 限制、Windows binary smoke、Docker health check 和交付证据检查。

流程状态：修订后执行 SPEC/PLAN 一致性审查。若通过，只进入冷启动验证；不得开始 Harness 实现。

## 契约与冷启动就绪修订

人工审查决策：完成四项小修复后有条件接受 SPEC；PLAN 在冷启动前仍需修复契约、依赖、构建路径和交付门禁。

已采纳的 SPEC 修改：

- 保留嵌套 `AgentDecision`，并定义 Provider/parser 序列：`LLMProvider.next -> LlmOutput -> parseAgentResponse -> AgentDecision`。
- 定义 `RunResult.status` 取值及其与允许的 `RunStopReason` 的映射。
- 增加 `PendingRunSnapshot`，使 `approve <run-id>` 可从新进程恢复运行。
- 将 WebUI 描述为以观察为主，仅提供最小 approve/reject 控件。

已采纳的 PLAN 修改：

- `ScriptedMockLLM` 返回原始 `LlmOutput`；mock 与真实 Provider 均经过相同 parser。
- parser 将未知工具、禁用工具和严格参数 schema 错误处理为 `invalid_action`。
- ToolRegistry dispatch 只接受已校验 `call_tool`，只返回 `ToolResult`。
- `run_tests` 使用 strict empty args，只执行配置的 `testCommand`。
- core 接口定义 LLM、tool registry、governance、feedback、memory、trace、approval 与 run snapshot 依赖。
- 冷启动验证由不同类型的全新 agent/session 执行依赖已满足的早期任务，不提供历史或额外口头解释。
- PLAN 增加依赖映射、worktree/PR 映射、TypeScript/Vite/Fastify build path、keytar/pkg 验证、持久化审批恢复测试和最终部署/CI 证据门禁。

流程状态：再次执行 SPEC/PLAN 一致性检查。若通过，只进入冷启动验证；实现继续暂停。

## 冻结就绪修复

人工审查决策：PLAN 架构和任务拆分通过；冷启动前还需三项确定性修复。

已应用修复：

- Task/worktree 映射在合并 governance 与 feedback 分支后，使用 `feature/integration` 执行 Tasks 8–9。
- Core Interfaces 定义全部此前引用的类型名称。
- `PendingRunSnapshot` 将 `elapsedMs` 设为必需，避免审批恢复重置墙钟预算。
- Task 5 的 RED 与 GREEN 验证同时运行 governance 和 run snapshot 测试。
- 新写入路径 canonicalization 从最近存在父目录拼接完整未解析后缀。
- WebUI 测试使用 React Testing Library 与 `jsdom`。
- Task 17 要求公网部署检查通过后才能完成，并为真实最终证据提供第二次提交。

流程状态：完成验证后，PLAN 可冻结并进入冷启动。冷启动门禁执行与审查前，实现仍暂停。

## 冷启动验证结果

人工审查决策：冷启动作为 SPEC/PLAN 清晰度实验是成功的，但 Task 1 与 Task 2 的实现提交不被接受为正式实现质量证据。

冷启动分支证据：

- Branch：`cold-start/claude-task1-2`。
- Base commit：`41cc012`。
- Task 1 commit：`c92792d`。
- Task 2 commit：`fd20b29`。
- Worktree/branch 处理：作为冷启动证据保留；实现提交不合并到 `main`，也不得 cherry-pick 到正式实现。

观察到的优点：

- 使用了隔离 worktree 与 branch。
- 只尝试 Task 1 和 Task 2。
- 未修改 `SPEC.md`、`PLAN.md`、`AGENT_LOG.md` 或 `SPEC_PROCESS.md`。
- Task 2 在缺少 `src/config/loadConfig.ts` 时形成真实模块级 RED。

阻塞性发现：

- 暂停行为：冷启动 agent 遇到 `.harness` 默认路径歧义时没有暂停，而是修改测试后继续。这违反冷启动指令，本身作为过程证据记录。
- Task 1 类型测试将 union 值复制到 runtime 数组中，无法可靠检测 production type 漂移。
- 测试文件未纳入 TypeScript typecheck，类型级失败可能被漏检。
- 脚手架建立后，Task 1 未展示真实 type-contract RED。
- Task 1 为属于 Tasks 3 和 8 的 `parseAgentResponse`、`HarnessCore` 创建了抛异常 runtime stub。
- Task 2 未实现 memory/trace 默认值，尽管任务标题与 SPEC 已要求默认行为。
- 当 `workspaceRoot` 是子目录时，`.harness` 默认路径含义不清。
- raw-secret 拒绝与未知字段策略没有完整规定。
- Task 2 使用 lexical path check，而 PLAN 文字写的是 canonical workspace。
- 未执行 PLAN 要求的 `npm ci`。
- 部分测试使用平台特定绝对路径，且未明确清理临时目录。

发现分类：

| 发现 | 主要责任 | 判断 |
| ---- | -------- | ---- |
| 自证明类型测试 | PLAN 不够具体 + agent 实现不严谨 | 共同责任 |
| 测试不在 `tsc` 范围内 | PLAN 缺少要求 | 规约缺陷 |
| 抛异常 runtime stub | 接口归属不清 + agent 范围控制失败 | 共同责任 |
| 缺失 `memory`/`trace` 默认值 | SPEC/PLAN 歧义 | 规约缺陷 |
| 遇到歧义未暂停 | agent 未遵守冷启动 prompt | agent 执行缺陷 |
| 未执行 `npm ci` | agent 偏离 PLAN | agent 执行缺陷 |
| 平台特定测试路径 | PLAN 规定不足 + agent 选择不当 | 共同责任 |

根据结果完成的文档修订：

- Task 1 要求测试纳入 `tsc` typecheck。
- Task 1 要求通过 production type import、`@ts-expect-error` 和 `satisfies` 测试，并禁止自证明的手写 union 数组。
- Task 1 明确只定义共享类型/接口，不得为 `parseAgentResponse` 或 `HarnessCore` 创建可执行实现或抛异常 stub。
- Task 1 要求脚手架启动后、完成前展示真实 type-contract RED。
- SPEC 与 PLAN 区分 `HarnessConfigInput` 和标准化 `HarnessConfig`。
- SPEC 与 PLAN 将省略的 `memory`/`trace` 默认值定义为 workspace-relative：`<canonicalWorkspace>/.harness/memory.json`、`<canonicalWorkspace>/.harness/traces`。
- SPEC 与 PLAN 将显式相对 config-owned path 定义为 config-file-relative，且仍须位于工作区内。
- SPEC 与 PLAN 定义 strict config schema，并在解析前递归拒绝敏感 key。
- PLAN 说明 Task 2 对不存在的 config-owned path 使用 lexical normalization；完整 symlink/nearest-parent canonicalization 属于 Task 5 governance。
- PLAN 要求 Task 2 测试使用可移植临时路径并清理。

关键修改前后对比：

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

流程状态：Pre-Implementation Gate 保持开启，直到人工确认这些修订。正式实现必须从修订后的 `main` 开始，而不是冷启动实现分支。

## 2026-08-03 — 冷启动门禁确认

- 人工确认：已审查冷启动发现及 commit `48a0a30` 中的修订。
- 随后进一步完善文档，记录暂停行为、分类发现、定义精确敏感 key 匹配，并在 PLAN 标记 runtime symbol 归属。
- 冷启动实现处理：只作为证据保留，不合并、不 cherry-pick。
- SPEC/PLAN 状态：已修订并批准正式实现。
- Pre-Implementation Gate：关闭。
- 正式实现必须从 `main` 的 `48a0a30` 或之后仅含文档修改的 descendant 开始。

## 2026-08-04 — Task 17 交付门禁说明

- Task 17 增加双 CI 与交付文档，但当时没有将外部证据标记为完成。
- 最终 GitHub Actions URL、NJU GitLab URL 或截图引用、最终 commit hash、状态、Docker build 状态与 Render 公网 WebUI URL 当时仍待补充。
- README 中的公网 mock-only WebUI URL 也要等 Render 实际部署并验证后才能填写。
- Reflection 文件只有骨架；最终 1500–2500 中文字正文必须由学生本人撰写。
- 本地验证确认离线测试、build、demo 和 binary 路径。Docker 验证延后到安装 Docker 的环境；GitHub Actions、NJU GitLab 与 Render 检查属于最终交付动作，而不是本地 Task 17 证据。

## 2026-08-05 — SPEC 后修订：重新分配双 CI 的 Docker 责任

**触发原因：** 真实环境执行表明 NJU GitLab 共享 runner 不支持 privileged Docker-in-Docker。原 SPEC §15 要求 GitLab CI 在执行相同离线测试的同时构建 Docker。实际 runner 中 DinD service 因 mount permission denied 失败，Docker daemon 未监听预期端口。

**修订：** SPEC §15 不再要求 GitLab 构建 Docker。修订后的要求为：

- GitHub Actions 运行离线测试、确定性 demo、Docker build、Windows x64 binary build、Windows binary smoke 与 artifact upload。
- NJU GitLab 运行 `unit-test`，执行 `npm ci`、`npm run ci:offline` 和 `npm run demo:deterministic`。
- NJU GitLab 共享 runner 不支持 privileged DinD；Docker build 由 GitHub Actions 覆盖。

**理由：** 这是由真实环境约束驱动的修订，不是掩盖失败。Dockerfile 是真实可构建的，并在 GitHub Actions 成功构建（见 `docs/verification/ci.md`）。双 CI 要求仍满足：两个平台都运行相同离线质量门和确定性 demo；Docker build 保留在能够真正执行的平台。

**人工确认：** 人工于 2026-08-05 审查并批准该修订。

**更新文档：**

- `SPEC.md` §15（CI Requirements）
- `.gitlab-ci.yml`（移除未使用 `package` stage）
- `PLAN.md`（Task 17 后续说明）
- `README.md`（CI 章节）
- `docs/verification/ci.md`（NJU GitLab 证据）
- `SPEC_PROCESS.md`（本节）
- `AGENT_LOG.md`（操作日志）

## 2026-08-05 — 实现后修订：Render 部署与评审指南

**触发原因：** Phase 1 合并到 `main` 后，人工部署 Render Web Service，agent 完成线上验证和文档更新。

**线上验证发现：**

1. **示例配置不可运行：** `harness.config.example.json` 引用了不存在的 `examples/mock-script.json`。配置结构合法，但 `harness run` 会因缺失 mock 脚本失败。通过创建 `examples/mock-scripts/basic-run.json` 并更新引用修复。

2. **README 只关注章节存在，而不以评审动作组织：** 原 README 满足必需章节检查，但没有指导评审者完成真实审计。评审者需要在不通读全文的情况下找到公网 URL、运行场景并检查证据。

**已应用修订：**

- **将 README 转换为评审审计指南：** 增加 Evaluator Quick Start、公网 URL、5 分钟验收路径、完整 CLI 命令参考、demo 场景表、配置参考、WebUI API 和更完整的分发/依赖说明。
- **更新 `SPEC.md` 文字：** 将“临时”部署表达改为已部署服务，并要求 README 包含评审指南内容。
- **使示例配置可运行：** `harness.config.example.json` 指向现有 mock 脚本，完整 `harness run` 可成功结束。
- **新增证据文档：** `docs/verification/render.md`（14 项 API 验证）、`docs/verification/final-checklist.md`（课程要求矩阵）。

**agent 与人工责任分离：**

- 人工：创建 Render Web Service，提供公网 URL。
- agent：执行线上验证、撰写证据、修复缺陷、重构文档。
- 双方均未虚构 URL、状态、hash 或部署信息。

**当时剩余：**

- 学生本人撰写 `REFLECTION.md` 正文。
- 获取 NJU GitLab pipeline URL。
- 最终证据提交，清除全部 pending 字段。
- 双 CI 最终 PASS。

## 2026-08-05 — 最终证据核对

**触发原因：** 学生提供完成运行时验证的候选提交 `07e7976...`，并确认 GitHub Actions run #30994601454 PASS、NJU GitLab pipeline #317991 PASS、Render deploy SHA `07e7976...` 和 GitHub Release 1.0。

**agent 动作：**

- 通过 git refs 验证 `origin/main` = `nju/main` = `07e7976...`。
- 通过 API 验证 GitHub Actions run：conclusion = success、headBranch = main、headSha = `07e7976...`。
- 通过 API 验证 GitHub Release 1.0：非 draft；资产 `nju-agent-harness-win-x64.exe`（76,950,832 bytes，SHA-256 `B23EA583...`）。
- 确认 Render health 与 scenarios endpoint 在线。
- 使用 TDD（RED → GREEN）创建含 20 项断言的 `tests/docs/finalEvidence.test.ts`。
- 围绕运行时验证候选提交重构 `docs/verification/ci.md`。
- 根据人工确认的 Render Dashboard 数据，将 deploy SHA 与 live 状态写入 `docs/verification/render.md`。
- 使用真实 PR 数量（6）、CI URL、Release asset 和 Render SHA 更新 `docs/verification/final-checklist.md`。
- 移除交付文档中所有旧占位符。
- 修复证据核对中发现的 README 文档错误：
  - `provider check` 原先被描述为网络可达性测试；修正为 mock readiness / credential availability。
  - 配置表原先使用嵌套 `llm.openaiCompatible`；修正为扁平 `llm.baseUrl`、`llm.model`、`llm.credentialRef`、`llm.timeoutMs`。
  - `credentialRef` 原先描述为 `<REF>_API_KEY` 转换约定；修正为精确 key 字符串。
  - 增加包含全部已验证 URL 的评审/提交链接表。
- 使用最终证据收口更新 PLAN、SPEC_PROCESS（本节）与 AGENT_LOG。
- 修正 `SPEC.md` §9.1 的配置 schema 列表：用扁平 `llm.baseUrl`、`llm.model`、`llm.credentialRef`、`llm.timeoutMs` 替代 `llm.openaiCompatible`。

**证据来源：**

- GitHub：通过 API 验证。
- GitLab：pipeline URL 与 PASS 状态由学生在已登录的 NJU GitLab UI 中人工确认。
- Render：deploy SHA 由学生从 Render Dashboard 人工确认。
- Release：通过 API 验证；下载资产并在本地计算 SHA-256。
- 未使用截图；没有虚构字段。

**剩余：**

- 学生本人撰写 `REFLECTION.md` 正文。
- Reflection 提交后确认最终 GitHub/GitLab CI PASS。

## 关键对话节选（原始开发对话补充证据）

说明：早期 brainstorming 的原始逐字转录在当前仓库中并未完整保留，因此上面的 12 次 Iteration 是当时形成的结构化过程记录。以下节选来自后续实际开发、合并门禁和评审对话，用于补充证明 human-owned decision、gate 与 review/fix 过程；这些节选不被冒充为缺失的早期 brainstorming 逐字稿。

### 对话节选 1 — PR #4 merge gate 与明确停止边界

人工：

> “PR #4 已通过最终 merge gate。请执行合并、合并后验证和 delivery worktree 初始化。”
>
> “完成 delivery worktree 的 baseline verification 后停止。不要开始 Task 10，也不要修改 Task 10–17 的文件。”

agent：

> “已完成 PR #4 合并、main 验证和 delivery worktree 初始化。未开始 Task 10，未修改 Task 10–17 文件。”

**决策与影响：** 人工明确控制 merge method、expected head/base、合并后验证和停止点。agent 只能在通过 gate 后创建 `feature/delivery`，不能提前进入 Task 10。这说明分支推进与 scope boundary 不是由 agent 自行放宽。

### 对话节选 2 — Tasks 10–17 的 subagent-driven + TDD 执行协议

人工：

> “请调用 subagent-driven-development，以 PLAN.md 为正式实施计划，从 Task 10 连续执行到 Task 17。”
>
> “对 Task 10、11、12、13、14、15、16、17 分别执行：1. 派遣一个新的 implementer subagent。…… 3. 实施时严格使用 TDD…… 7. 每个 Task 完成后派遣一个未参与实现的 task reviewer……”

agent：

> “我会按你给的 delivery 分支规则推进：先读取 SDD 工作流和 Tasks 10–17 的实际 PLAN 内容，做一次阻塞性冲突扫描；若没有硬冲突，直接从 Task 10 开始派 implementer。”

**决策与影响：** `PLAN.md` 被明确设为实施权威；每个 Task 使用 fresh implementer，先 RED 再 GREEN，并由独立 reviewer 检查 SPEC/PLAN compliance、代码质量、安全边界与范围扩张。Critical/Important 必须进入 fix loop，人工没有允许 agent 跳过 task review 或改用“先实现后补测试”的流程。

### 对话节选 3 — pre-PR 人工评审实际改变实现

人工：

> “对 feature/delivery 执行最后一次 pre-PR review-fix loop。”
>
> “Important 2：真正取消超时的 Provider 请求”
>
> “Important 3：非 JSON 非 2xx 必须保持 HTTP error”
>
> “Important 4：不得通过 redaction 静默改变可执行 pending action”

agent：

> “四个 Important 都是可验证的工程问题：SHA 文档错配、provider timeout 未 abort、默认 fetch transport 的非 JSON HTTP 分类、以及 ‘redaction 不能改写可恢复执行动作’。我先用 git rev-parse 和代码现状做基线核对，然后分批写 RED tests。”

后续 agent 对安全边界的确认：

> “当前实现会把 pending action 里的 secret 红成 [REDACTED] 后保存，这确实会改变恢复时的可执行动作。我会改成更保守的 V0 行为：任何待恢复执行状态含已配置 secret，就在保存 approval/snapshot 前 fail closed，不保存、不执行、不尝试恢复替换。”

**决策与影响：** 这一轮人工评审直接触发了真实实现修改：Provider timeout 增加 `AbortSignal` 取消；默认 fetch transport 对非 JSON HTTP 失败保持 HTTP 分类；含 secret 的 pending executable state 从“脱敏后继续恢复执行”改为 fail-closed；同时核对并修正文档中的完整 commit SHA。对应修复通过 RED/GREEN、scoped re-review 后才进入 PR。

### 对话节选证据说明

上述三轮节选分别证明：

1. 人工拥有 merge gate、branch/worktree 和停止边界的最终决定权；
2. 人工明确规定 fresh subagent、TDD 与独立 reviewer 的执行协议；
3. 人工 review finding 会实质改变实现，而不是只做形式确认。

结合前文 12 次 brainstorming / revision 结构化记录、冷启动验证和 `AGENT_LOG.md`，这些原始对话节选构成课程要求中“关键对话 / 人工干预 / agent 反馈闭环”的补充过程证据。
