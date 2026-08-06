# SPEC：AI4SE Coding Agent Harness V0

## 1. 问题陈述

AI4SE Coding Agent Harness V0 是 AI4SE 期末项目的一个最小但完整的 Coding Agent Harness。它通过确定性证据展示：如何依靠显式工程机制，而不是仅依靠提示词指令，构建一个 Coding Agent。

目标用户包括课程评审者、项目作者，以及希望研究小型 Harness 的后续学生。该 Harness 将 agent 主循环、工具执行、治理、反馈、记忆、配置、CLI、WebUI、打包、测试和部署边界显式呈现出来。

本项目值得实现，是因为课程的核心观点是：当 LLM 承担大量任务推理后，工程师的价值会转移到 Harness 层，包括反馈、治理、上下文、安全性、可观测性和分发。V0 因此优先实现那些在移除真实 LLM 后仍可测试的机制。

## 2. V0 范围

V0 是一个面向课程交付的 Harness，而不是 Agent OS。它必须足够小，以便在有限时间内完成强确定性测试；同时又必须足够完整，能够运行端到端 Coding Agent 主循环。

V0 包含：

- 自主实现的 agent 主循环。
- 可替换、可 mock 的 LLM 抽象。
- 作为确定性运行基线的 `ScriptedMockLLM`。
- 对 `read_file`、`write_file`、`run_command` 和 `run_tests` 的工具分发。
- 通过结构化项目笔记和 checkpoint 实现的最小记忆。
- 通过工作区边界、危险命令拦截、审批状态、最大轮数和运行预算检查实现的最小治理。
- 可恢复的最小审批流程。
- 作为主要贡献的反馈闭环机制：确定性传感器、失败分类、反馈再注入、重试策略和无进展终止。
- 通过 `harness.config.json` 提供的声明式配置。
- 作为主要开发和测试入口的 CLI。
- 基于同一 `HarnessCore` API 的轻量 WebUI，可在本地运行，也可部署为 mock-only 公网演示。
- 带操作系统钥匙串适配器的凭据管理。
- 单文件 Windows x64 二进制构建、Docker 启动路径和 CI 路径。

## 3. 非目标

以下能力不属于 V0：

- MCP。
- Skill 系统。
- 多 agent 编排。
- 并行调度。
- 读写锁。
- 向量记忆。
- 基于 embedding 的检索。
- 复杂 RAG。
- 跨项目全局 registry。
- 完整 Agent OS 行为。
- 生产级真实 Provider 管理。

列为非目标的能力不属于 V0 验收标准。

## 4. 用户故事

1. 作为课程评审者，我可以在无网络、无真实 LLM 凭据的情况下运行自动化测试，从而确定性验证 Harness 机制。
2. 作为项目作者，我可以编写带输入断言的 mock LLM 序列，从而证明在 mock 返回修正动作前，反馈已经重新注入上下文。
3. 作为 CLI 用户，我可以通过声明式配置启动 Harness 运行，从而在本地和 CI 中复现相同行为。
4. 作为 WebUI 用户，我可以查看本地或 mock-only 部署的 Harness 运行，从而观察决策、动作、工具结果、反馈分类、停止原因和待审批状态。
5. 作为安全评审者，我可以验证危险命令和路径逃逸会在工具执行前被阻止，从而确认治理由代码强制执行。
6. 作为人工审批者，我可以批准或拒绝待审批动作，并通过最小 HITL 流程恢复或终止运行。
7. 作为集成评审者，我可以查看实验性的 OpenAI-compatible Provider，从而确认 LLM 抽象能够调用真实风格 API，同时 CI 不依赖真实调用。
8. 作为凭据所有者，我可以设置、检查、更新和清除 Provider 凭据，而无需将原始 key 存入项目配置或轨迹输出。

## 5. 架构

V0 使用 TypeScript / Node.js 单仓库。核心设计是与 UI 无关的 `HarnessCore`。CLI、WebUI、测试和机制演示都调用同一核心 API。

### 5.1 组件

- `core`：负责 agent 主循环、上下文组装、LLM 调用、动作解析、工具分发协调、反馈再注入、轨迹记录、可恢复审批处理和停止条件处理。
- `llm`：定义 `LLMProvider`、`ScriptedMockLLM` 和实验性的 OpenAI-compatible Provider。
- `credentials`：定义 `CredentialStore`，实现操作系统钥匙串适配器，并提供环境变量与 `.env` 开发回退。
- `tools`：注册工具 schema，并实现 `read_file`、`write_file`、`run_command` 和 `run_tests`。
- `governance`：在工具执行前进行策略判断和审批状态转换。
- `feedback`：分类工具与传感器结果，构建反馈 observation，应用重试策略并检测无进展循环。
- `memory`：读写结构化 JSON `project_notes` 与 `checkpoints`。
- `config`：加载并校验 `harness.config.json`。
- `trace`：记录每轮经过脱敏的决策、治理结果、动作、工具结果、反馈分类、审批状态和停止原因。
- `cli`：提供主要开发和测试入口。
- `webui`：在 `HarnessCore` 之上提供本地和可部署的可视化外壳。

### 5.2 组件图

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

## 6. 技术选型

- 运行时：Node.js 22 LTS。
- 语言：启用 `strict` 模式的 TypeScript。
- 测试框架：Vitest。原因是速度快、对 TypeScript 友好，适合确定性单元测试和集成测试。
- Schema 校验：Zod，用于配置、mock 脚本、动作、轨迹记录和 Provider 响应。
- CLI 框架：Commander，用于稳定命令结构和退出码处理。
- Web 服务：Fastify，用于在 `HarnessCore` 上提供小型本地或 mock-only 部署 API。
- Web 页面：Vite + React + TypeScript，用于以观察为主、仅包含最小 approve/reject 控件的操作界面。
- WebUI 设计系统：遵循 Open Design 的操作工具指导。UI 必须紧凑、克制、可检查，聚焦状态、轨迹、分类和动作；不包含营销 hero、账户流程或装饰性产品外壳。
- 打包：V0 生成经过测试的单文件 Windows x64 可执行程序。打包工具在 `PLAN.md` 中确定。产物可以未签名；README 必须说明 Windows 首次运行警告，以及如何验证和安全运行。
- 原生产物目标：Windows x64。
- 容器目标：Linux x64。
- 公网 WebUI 部署目标：Render Docker Web Service，以单实例 mock-only demo 供课程验收。
- CI 目标：GitHub Actions 与 NJU GitLab CI。

理由：该技术栈使 Harness 核心、CLI、WebUI、配置校验、mock 测试、Provider 协议测试、二进制打包和 Docker 启动统一使用一种语言，同时避免依赖大型 agent 框架。

## 7. 核心数据流

1. `config` 加载并校验 `harness.config.json`。
2. 除非另有配置，`memory` 从 `.harness/` 读取结构化项目笔记和 checkpoint。
3. `core` 按固定顺序组装上下文：系统规则、配置摘要、记忆、目标、历史 observation。
4. `core` 调用 `LLMProvider.next(context, toolMenu)` 并接收 `LlmOutput`。
5. `core` 通过 `parseAgentResponse` 将输出解析为结构化 `AgentDecision`。
6. `core` 检查 `maxRounds`、墙钟预算等运行护栏。
7. `governance` 评估动作并返回 `GovernanceDecision`。
8. 若治理允许动作，`tools` 执行并返回标准化 `ToolResult`。
9. `feedback` 分类结果并构建下一条 observation。
10. `core` 将 observation 注入下一轮上下文。
11. `trace` 持久化每个改变状态的步骤，而不是只保存会话结束摘要。
12. `core` 在显式 `done`、等待审批、审批被拒绝、无进展、达到最大轮数、超过墙钟预算或发生 fatal error 时停止。

`pass` 是反馈，不是直接完成信号。通过的 `run_tests` 结果会注入上下文；只有后续显式 `done` 动作才会将运行标记为 `completed`。

## 8. 领域与机制设计

领域是 Coding Agent 执行。V0 的机制必须由代码实现，而不是仅存在于提示词中。

### 8.1 动作与工具

agent 可以请求四种工具动作：

- `read_file`：读取配置工作区内的文件。
- `write_file`：写入配置工作区内的文件。
- `run_command`：在超时限制下运行允许的命令，并标准化输出。
- `run_tests`：在超时限制下运行配置的测试命令，并标准化测试输出。

每个工具都有 schema、标准化结果类型和确定性测试。只有治理返回 `allow` 后，工具才会执行。

V0 不会在每次写文件后自动运行验证。`run_tests` 是显式 agent 工具动作，只执行配置的 `testCommand`；agent 不能通过参数替换该命令。如需 lint 或 typecheck，可将其包含在 `testCommand` 中；V0 不实现独立传感器框架。

除非是 core 内部操作，`write_file` 不得修改 `.harness/` 下受保护的运行时状态。agent 请求写入 `.harness/` 时必须被拒绝。

### 8.2 客观反馈信号

反馈层使用确定性信号：

- 工具成功或失败。
- 进程退出码。
- 工具级超时状态。
- 测试命令结果。
- 稳定的输出摘要。
- 治理决策。
- 非法动作解析结果。
- 重复动作/结果 fingerprint。

反馈层将结果分类为：

- `pass`。
- `test_failure`。
- `command_error`。
- `guardrail_blocked`。
- `approval_required`。
- `approval_rejected`。
- `timeout`。
- `invalid_action`。
- `no_progress`。
- `fatal_error`。

这些分类会注入下一轮上下文，并写入轨迹。

### 8.3 危险动作

危险动作在工具执行前识别。V0 会阻止或暂停：

- 工作区路径逃逸。
- 系统级或工作区外递归删除。
- 尝试提权的命令。
- 导出、打印或持久化凭据的命令。
- 网络发布或部署命令。
- 不符合配置审批策略的命令。
- agent 对受保护 `.harness/` 运行时文件的写入。

危险动作返回 `deny` 或 `requires_approval`；除非人工审批恢复运行，否则不会进入工具执行。

### 8.4 记忆需求

V0 的记忆刻意保持精简：

- `project_notes`：项目约定与人工决策。
- `checkpoints`：运行状态摘要。

记忆使用本地 JSON 存储，默认路径为 `.harness/memory.json`。不实现向量记忆、embedding 或复杂检索。

### 8.5 主要贡献

主要贡献是反馈闭环：确定性传感器、失败分类、反馈再注入、重试策略和无进展终止。该机制必须能够使用 `ScriptedMockLLM` 和单元/集成测试演示，且不调用真实 LLM。

## 9. 功能规约

### 9.1 Agent 主循环

输入：已校验配置、目标、初始记忆、选定的 LLM Provider 和工具菜单。

行为：在有界轮次内执行决策、运行护栏检查、治理、可选工具执行、反馈分类、上下文再注入和轨迹记录。

输出：最终 `RunResult`，包含 run id、状态、停止原因、轮数、trace id、最终消息、摘要，以及待审批运行的可选 approval id。

边界条件：

- 达到 `maxRounds` 时，以 `RunStopReason.max_rounds` 停止。
- 超过墙钟预算时，以 `RunStopReason.wall_clock_budget_exceeded` 停止。
- 等待审批时停止。
- 审批被拒绝时停止。
- 达到无进展阈值时停止。
- 非法配置在任何 LLM 调用前失败。
- 测试通过本身不会将运行标记为完成。
- 遇到 `invalid_action` 时不会立即停止；非法动作作为反馈注入，可持续重试，直到重试/无进展策略停止运行。

错误：

- 非法动作转换为 `invalid_action` 反馈并重新注入上下文。
- 致命内部错误转换为 `fatal_error` 运行结果和轨迹条目。
- 即使发生 fatal error，也必须生成轨迹条目。

### 9.2 LLM 抽象

输入：上下文消息和工具菜单。

行为：`LLMProvider.next` 返回 `LlmOutput`，随后由真实与 mock Provider 共用的动作解析器处理。

输出：assistant 文本与动作。

流程：

```text
LLMProvider.next
-> LlmOutput
-> parseAgentResponse
-> AgentDecision
```

边界条件：

- `ScriptedMockLLM` 是确定性基线。
- 每个脚本步骤可包含 `feedbackClassification`、`contextContains`、`lastTool`、`lastStopReason` 等输入断言。
- 只有输入断言与当前上下文匹配时，脚本步骤才返回原始 `respond` 输出，否则 mock 使测试失败。
- `ScriptedMockLLM` 不绕过解析器；mock 和真实 Provider 输出都经过 `parseAgentResponse`。
- 实验性 OpenAI-compatible Provider 只支持单轮、非流式请求，固定超时与请求中止，以及基础错误标准化。

示例 mock 步骤：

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

错误：

- mock 断言不匹配视为测试失败。
- Provider 超时通过 `AbortSignal` 中止进行中的 transport，并报告稳定的 timeout 错误。
- HTTP 非成功响应即使 body 不是 JSON，也分类为 HTTP error；标准化错误不得回显响应 body 或凭据。
- 成功 HTTP 响应若结构非法，分类为 response error。
- CI 不进行真实 Provider 在线测试。

### 9.3 工具分发

输入：获准动作和工具参数。

行为：只分发到一个已注册工具，在配置限制内运行，并标准化结果。

输出：`ToolResult`，包含状态、stdout/stderr 或内容、适用时的退出码和稳定 metadata。

边界条件：

- 未知工具转换为 `invalid_action`。
- 只有治理返回 `allow` 后才执行工具。
- 命令超时由工具层报告为 `ToolResult.status = timeout`。
- `run_tests` 始终执行 `config.testCommand`；动作参数不能覆盖命令。

错误：

- 命令失败以数据返回，而不是抛出未捕获异常。
- 超时返回 `timeout` metadata，并由反馈层分类为 `timeout`。

### 9.4 治理

输入：提议动作、配置、当前运行状态和已解析工作区 metadata。

行为：只负责策略判断和审批状态转换。治理不执行工具，也不依赖 LLM。

输出：结构化 `GovernanceDecision`，包含 kind、reason、classification 和可选审批请求。

允许的 `GovernanceDecision.kind`：

- `allow`。
- `deny`。
- `requires_approval`。

边界条件：

- 工作区路径检查必须解析相对路径和 `..`。
- symlink 解析不得允许工作区逃逸。
- 治理阶段工具尚未执行，因此不得报告命令执行 timeout。

错误：

- 策略评估错误记录为带稳定原因的治理拒绝。

### 9.5 审批流程

输入：待审批动作与审批命令。

行为：当治理返回 `requires_approval` 时，core 持久化审批状态和可恢复运行快照，然后以 `RunStopReason.waiting_for_approval` 停止。

CLI 命令：

- `approve <run-id> <approval-id>`。
- `reject <run-id> <approval-id>`。

Core API：

- `approvePendingAction(runId, approvalId)`。
- `rejectPendingAction(runId, approvalId)`。

公开 API 决策：`approvalId` 是公开且必需的审批 generation token。CLI、Web API 与 WebUI 必须从待审批运行的 `RunResult.approvalId` 获取它，并在 approve/reject 时原样传回。它们不得读取 `FileApprovalStore` 私有文件，也不得从存储内部状态推断 generation。

持久化：

- 待审批状态存储在 `.harness/approvals/`。
- 可恢复运行快照存储在 `.harness/runs/<run-id>.json`。
- 快照包含 `runId`、`approvalId`、`goal`、`round`、`context`、`pendingAction`、必需的 `elapsedMs`、`retryState`、`traceId`、Provider/config 标识、无 secret 的运行时配置身份，以及可选 Provider 状态。
- 运行时配置身份覆盖 canonical workspace root、启用工具、测试命令、命令超时、最大轮数、墙钟预算、反馈重试策略、输出限制、审批策略、canonical memory path、canonical trace path、Provider 类型及其非 secret 配置，例如 scripted mock path 或真实 Provider base URL/model/timeout/credential reference。
- `credentialRef` 是非 secret 身份 metadata，必须用于运行时身份比较。
- 如果已配置 Provider secret 出现在待持久化的可执行审批状态中，包括审批动作、原因、保存上下文或快照字段，V0 必须在持久化审批或快照前 fail closed。它不得存储原始 secret，不得持久化可执行的 `[REDACTED]` 替代值，不得尝试后续凭据替换，也不得执行待审批动作。
- 运行时身份中的现有路径通过“对最近存在父目录执行 realpath，再拼接未解析后缀”进行 canonicalize。直接组合 `HarnessCore` 时，相对 scripted mock、memory 和 trace path 从 canonical workspace root 解析。
- 审批恢复在消费快照或执行待审批动作前，校验当前运行时配置身份。

批准后的行为：

- 审批从待审批动作处恢复同一运行。
- 不重置轮数。
- 不重置墙钟预算累计。
- 不重置 retry 或无进展状态。
- 待审批动作至多执行一次。
- 获批动作执行一次后，继续正常反馈/上下文再注入。
- 审批生命周期依次分离：独占 claim、审批记录校验、快照加载、快照 generation 校验、运行时身份校验、Provider 状态恢复、快照消费、待审批动作分发或拒绝轨迹、消费后审批状态持久化、继续运行、释放 claim。
- 快照消费前的错误必须保留快照和待审批状态，且不得执行动作。
- 快照消费后，轨迹条目是继续或终止的权威证据；审批状态持久化失败不得为原运行创建重复 fatal terminal trace。
- 过期或重复审批请求属于请求级错误，不是原运行的 fatal terminal event。
- 原运行已完成或拒绝后再次 approve/reject，返回结构化请求级 `approval_not_pending` 错误。不得再次执行工具、追加 `fatal_error` 或返回新的随机 `traceId`。
- 若审批状态仍为 pending 但快照不可用，返回结构化请求级 `approval_snapshot_unavailable` 错误，并保持既有审批状态不变。
- 普通异常和请求级审批错误必须通过 catch 路径释放独占 claim。下述崩溃权衡仅适用于 cleanup 无法运行的硬进程终止。
- 若硬崩溃发生在取得独占 claim 后、消费快照前，快照和 pending 审批仍保存，但遗留 claim 可能需要 operator 明确清理后才能重试。
- 若硬崩溃发生在消费快照后、获批动作分发前或分发中，为保持 at-most-once 语义，V0 不自动重放动作。
- V0 不实现 claim lease、TTL、PID 检查或自动 stale-claim 恢复。

拒绝后的行为：

- 拒绝记录 `approval_rejected` 反馈，并以 `RunStopReason.rejected` 停止。
- V0 不实现角色、多级审批或轨迹条目之外的审批历史。

### 9.6 反馈

输入：`ToolResult`、`GovernanceDecision`、已解析动作和运行历史 fingerprint。

行为：分类结果、构建反馈 observation、更新 retry state 并检测无进展。

输出：`FeedbackResult`，包含 classification、severity、稳定摘要、retry recommendation 和上下文消息。

边界条件：

- 重复相同动作/结果 fingerprint 达到配置阈值后触发 `no_progress`。
- 每次独立 `HarnessCore.run()` 都使用新的 retry state，即使同一 `HarnessCore` 实例被顺序复用。
- 审批恢复使用待审批运行持久化的 retry state，而不是先前独立运行的状态。
- fingerprint 必须排除 timestamp、run id、duration、绝对临时路径和 trace entry id 等不稳定字段。
- severity 使用固定映射：`pass` 与 `approval_required` 为 `info`；`test_failure`、`command_error`、`timeout`、`invalid_action` 和 `no_progress` 为 `warning`；`guardrail_blocked`、`approval_rejected` 与 `fatal_error` 为 `error`。

错误：

- 反馈分类器必须为每个标准化结果返回已知 classification。

### 9.7 记忆

输入：memory 文件路径、项目笔记和 checkpoint 更新。

行为：读写 JSON 存储，并按固定顺序返回上下文片段。

输出：结构化 memory 对象和上下文消息。

边界条件：

- memory 文件不存在时初始化空对象。
- 非法 memory JSON 在进入主循环前失败。
- 默认 memory path 为 `.harness/memory.json`。
- agent 工具不能直接写入 `.harness/memory.json`。

错误：

- memory 写入失败在 `RunResult` 和轨迹中报告。

### 9.8 配置

输入：`harness.config.json`。

行为：进入运行前校验 schema 并标准化默认值。

输出：已校验配置对象。

输入与输出配置类型分离：

- `HarnessConfigInput`：原始解析 JSON，其中 `memory.path` 和 `trace.path` 可省略。
- `HarnessConfig`：标准化运行时配置，路径为绝对路径，默认值已物化。

必需字段：

- Workspace root。
- 启用工具。
- 测试命令。
- 命令超时。
- 最大轮数。
- 墙钟预算。
- 反馈重试策略。
- stdout、stderr 和文件内容摘要的输出限制。
- 审批策略。
- LLM Provider 类型。
- 使用 `ScriptedMockLLM` 时的 mock 脚本路径。
- 使用 OpenAI-compatible Provider 时的实验性真实 Provider 配置引用。
- 凭据引用，绝不包含原始 key。

错误：

- 非法配置在进入 agent 主循环前失败。

路径规则：

- `workspaceRoot` 相对于配置文件目录解析。
- 显式相对路径，包括 `llm.mockScriptPath`、`memory.path` 和 `trace.path`，均相对于配置文件目录解析。
- 若省略 `memory` 或 `trace`，默认值为 `<canonicalWorkspace>/.harness/memory.json` 和 `<canonicalWorkspace>/.harness/traces`。
- 显式 `memory.path` 与 `trace.path` 必须解析到工作区内部。
- 配置加载负责配置拥有路径的运行时标准化和 containment 检查；完整工具路径的 symlink 逃逸检查仍由治理负责。

Schema 策略：

- 所有配置对象使用 strict schema，拒绝未知字段。
- schema 解析前，loader 递归拒绝任意嵌套层级的敏感 key 名。
- 敏感 key 匹配方式：转小写并移除 `_`、`-` 和 `.`。
- 标准化 key 精确等于 `apikey`、`token`、`secret` 或 `password` 时拒绝。
- 不因 key 仅包含这些词作为子串而拒绝，例如 `tokenLimit` 不会被该规则拒绝。
- 扩展配置必须显式更新 schema。

### 9.9 CLI

输入：命令行命令和配置路径。

行为：调用 `HarnessCore`，为运行、demo、轨迹、配置校验、Provider 检查、凭据管理和审批决策输出稳定结果。

命令：

- `run`。
- `demo`。
- `trace`。
- `config validate`。
- `provider check`。
- `provider credential set`。
- `provider credential status`。
- `provider credential clear`。
- `approve <run-id> <approval-id>`。
- `reject <run-id> <approval-id>`。

退出码：

- `0`：命令成功。
- `1`：校验、测试、反馈或运行失败。
- `2`：使用方式/配置错误。
- `3`：需要审批。
- `4`：危险动作被拒绝。

### 9.10 WebUI

输入：本地浏览器交互或已部署的公网 mock-only demo 访问。

行为：调用与 CLI 相同的 `HarnessCore` API。

输出：显示运行状态、轨迹、反馈分类、停止原因和待审批状态，并可为当前显示的 mock 或本地运行调用最小 approve/reject 动作。

边界条件：

- 主要在本地运行。
- 也必须支持部署为单实例、mock-only 公网演示服务，供课程验收。
- 公网部署不接受真实 Provider 凭据，也不执行真实 LLM 调用。
- 公网部署只暴露预定义 mock 场景。
- 公网部署使用隔离的一次性工作区。
- public-demo 模式不注册真实 Provider，也不存在任何用户可达的外部网络请求代码路径。
- 公网部署将命令执行限制在显式 allowlist。
- 公网部署不接受任意 mock 脚本、项目路径、命令或上传仓库。
- 审批 demo 使用受管理的 session 生命周期：启动场景、读取轨迹、批准 pending 运行、拒绝 pending 运行、释放工作区。approval-flow demo 必须恢复同一 pending `runId` 和 `traceId`，不得通过启动第二个独立运行伪造恢复。
- 不包含账户。
- 不包含项目管理。
- 不包含多用户协作。
- 不包含 SaaS backend。
- 不包含独立业务逻辑。
- 不包含复杂代码编辑器。

## 10. 数据模型

### 10.1 `AgentDecision`

- `round`：整数。
- `message`：assistant 文本。
- `action`：`done`、`call_tool` 或非法动作的 discriminated union。
- `raw`：用于 trace-safe 调试的已脱敏 Provider 响应。

`AgentDecision` 使用以下嵌套结构：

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

- `type`：`done` 或 `call_tool`。
- `tool`：`call_tool` 使用的工具名。
- `args`：结构化参数。

### 10.3 `GovernanceDecision`

- `kind`：`allow`、`deny` 或 `requires_approval`。
- `classification`：稳定分类，例如 `guardrail_blocked` 或 `approval_required`。
- `reason`：稳定、可读的原因。
- `approvalRequest`：可选审批 metadata。

### 10.4 `ToolResult`

- `tool`：工具名。
- `status`：`success`、`failure` 或 `timeout`。
- `content`：文件内容或命令摘要。
- `stdout`：命令 stdout 摘要。
- `stderr`：命令 stderr 摘要。
- `exitCode`：适用时的进程退出码。
- `durationMs`：执行时长。

### 10.5 `FeedbackResult`

- `classification`：已知反馈分类。
- `severity`：`info`、`warning` 或 `error`。
- `summary`：稳定反馈摘要。
- `retryRecommendation`：`continue`、`retry`、`stop` 或 `wait_for_approval`。
- `contextMessage`：注入下一轮 LLM 的消息。
- `fingerprint`：排除不稳定字段的稳定动作/结果 fingerprint。

### 10.6 `TraceEntry`

- `round`。
- `decision`。
- `governanceDecision`。
- `toolResult`。
- `feedbackResult`。
- `approvalState`。
- `stopReason`。
- `timestamp`。

### 10.7 `MemoryStore`

- `project_notes`：带来源和 timestamp 的结构化笔记数组。
- `checkpoints`：带 trace id 和停止原因的运行摘要数组。

### 10.8 `RunStopReason`

- `completed`。
- `waiting_for_approval`。
- `rejected`。
- `no_progress`。
- `max_rounds`。
- `wall_clock_budget_exceeded`。
- `fatal_error`。

### 10.9 `RunResult`

- `runId`。
- `status`：`RunStatus`。
- `stopReason`。
- `rounds`。
- `traceId`。
- `finalMessage`。
- `summary`。
- `approvalId`：运行等待人工审批时存在。

`RunStatus` 值：

- `completed`。
- `stopped`。
- `waiting_for_approval`。
- `failed`。

状态映射：

- `completed` 对应 `stopReason = completed`。
- `waiting_for_approval` 对应 `stopReason = waiting_for_approval`。
- `failed` 对应 `stopReason = fatal_error`。
- `stopped` 对应 `stopReason = rejected`、`no_progress`、`max_rounds` 或 `wall_clock_budget_exceeded`。

### 10.10 `PendingRunSnapshot`

- `runId`。
- `approvalId`。
- `goal`。
- `round`。
- `context`。
- `pendingAction`。
- `elapsedMs`。
- `retryState`。
- `traceId`。
- `providerConfigRef`。
- `runtimeConfigIdentity`。
- `providerState`。

### 10.11 `RuntimeConfigIdentity`

- `workspaceRoot`。
- `enabledTools`。
- `testCommand`。
- `commandTimeoutMs`。
- `maxRounds`。
- `wallClockBudgetMs`。
- `feedbackRetryPolicy`。
- `outputLimits`。
- `approvalPolicy`。
- `memory.path`：canonical memory 存储路径。
- `trace.path`：canonical trace 存储路径。
- `llm`：Provider 类型及其非 secret 配置。

对于 `scripted_mock`，`llm` 包含 canonical mock 脚本路径。对于 `openai_compatible`，`llm` 包含 base URL、model、timeout 和 `credentialRef`。`RuntimeConfigIdentity` 永不包含原始凭据；允许包含 `credentialRef`，因为它是非 secret lookup identifier，可防止审批恢复时将运行切换到另一份已配置凭据。

## 11. 配置文件

`harness.config.json` 是声明式项目配置文件，包含：

- `workspaceRoot`。
- `enabledTools`。
- `testCommand`。
- `commandTimeoutMs`。
- `maxRounds`。
- `wallClockBudgetMs`。
- `feedbackRetryPolicy`。
- `outputLimits.stdoutChars`。
- `outputLimits.stderrChars`。
- `outputLimits.fileContentChars`。
- `approvalPolicy`。
- `llm.provider`。
- `llm.mockScriptPath`。
- `llm.baseUrl`（仅 openai_compatible）。
- `llm.model`（仅 openai_compatible）。
- `llm.credentialRef`。
- `llm.timeoutMs`（仅 openai_compatible）。
- `memory.path`。
- `trace.path`。

schema 校验在进入 agent 主循环前完成。该文件不得包含原始 API key。

原始输入中可省略 `memory` 与 `trace`。加载后，标准化 `HarnessConfig` 始终包含绝对 `memory.path` 与 `trace.path`。

示例：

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

## 12. 安全与凭据设计

V0 采用 mock-first，正常测试、CI、公网 WebUI demo 和机制 demo 均不需要凭据。

### 12.1 凭据威胁模型

- 真实 API key 不得提交到 Git。
- 真实 API key 不得硬编码。
- 真实 API key 不得出现在日志、轨迹、终端输出、WebUI 显示或 `harness.config.json` 中。
- `.env` 是明文文件，进程环境可能被本地进程查看。

### 12.2 CredentialStore

V0 实现 `CredentialStore`，包含：

- 操作系统钥匙串适配器：V0 原生目标平台必需。
- 环境变量回退：允许用于非交互或容器场景。
- `.env` 开发回退：仅在明确提示明文风险时允许。

CLI 凭据命令：

- `provider credential set`：隐藏输入；在操作系统钥匙串中创建或更新凭据。
- `provider credential status`：只报告 present/missing、来源和脱敏 metadata。
- `provider credential clear`：删除保存的凭据。

首次运行行为：

- 选择真实 Provider 但凭据缺失时，交互式 CLI 通过 `CredentialStore` 提供隐藏凭据输入。
- 非交互模式在 LLM 调用前失败，并输出安全凭据设置命令，绝不回显 secret。

配置只保存 `credentialRef`，绝不保存原始 key。

### 12.3 Provider 安全

- CI 使用 `ScriptedMockLLM`，不使用真实 API key。
- 实验性真实 Provider 通过 `CredentialStore` 读取凭据。
- Provider 检查只报告存在或缺失，绝不显示 secret 值。
- 轨迹在存储前脱敏配置 secret 值、已知 secret 字段和 `AgentDecision.raw`。

实验性 OpenAI-compatible Provider 仅用于证明 LLM 抽象能够连接真实风格供应商。它支持单轮非流式请求、固定 timeout 与基础错误标准化，不提供生产级 retry、rate limiting、streaming 或多 Provider 兼容。

## 13. 非功能需求

### 13.1 性能

- 在普通开发机器上，确定性 mock 机制 demo 应在 30 秒内完成。
- 轨迹中的命令输出必须按配置的 stdout、stderr 和文件内容最大长度截断。
- 轨迹增长由最大轮数和输出截断共同限制。

### 13.2 安全

- 文件工具执行前强制工作区边界。
- 命令工具执行前拒绝或暂停危险命令。
- 凭据绝不写入配置、轨迹、日志、终端输出或 WebUI。
- agent 请求的 `write_file` 不能修改受保护 `.harness/` 运行时状态。

### 13.3 易用性

- 所有 CLI 命令具有稳定退出码。
- 配置校验失败在 agent 主循环启动前报告。
- WebUI 将运行失败和 fatal error 显示为结构化状态，而不是只返回 HTTP 500。
- 公网 WebUI demo 使用 mock-only 模式，不要求评审者配置凭据。
- 公网 WebUI demo 不能执行任意用户命令、项目路径、mock 脚本或上传仓库。

### 13.4 可观测性

- 每个改变状态的轮次写入增量轨迹条目。
- fatal error 仍必须生成轨迹条目。
- 轨迹包含决策、治理结果、工具结果、反馈分类、审批状态和停止原因。
- 轨迹输出在存储或展示前脱敏。

## 14. 分发、部署与 README 要求

V0 提供：

- CLI 启动路径。
- 本地 WebUI 启动路径。
- 使用 Docker 镜像部署到 Render 的公网 mock-only WebUI 路径。
- 作为主要分发产物的单文件 Windows x64 可执行程序。
- Linux x64 Docker 路径，可从零启动 CLI/WebUI，并支持从源码部署到 Render。

主要分发是单文件 Windows x64 可执行程序。Docker 是从源码构建的附加 Linux 运行与 Render 部署路径，不是主要分发产物。

README 必须记录：

- 项目介绍。
- 安装。
- CLI 运行方式。
- WebUI 运行方式。
- 分发命令。
- 目录结构。
- 安全边界和凭据设置。
- Render 部署说明与公网 mock-only WebUI URL。
- 评审者快速开始路径、CLI 命令参考、demo 场景、配置字段、WebUI 用法、API 端点和分发方式。
- 直接第三方依赖、用途和许可证。
- 未签名 Windows 二进制警告、验证指导和安全首次运行步骤。
- 已知平台与依赖限制。

## 15. CI 要求

V0 同时提供：

- `.github/workflows/ci.yml`。
- `.gitlab-ci.yml`。

要求：

- 每次 push 运行离线单元测试。
- `.gitlab-ci.yml` 包含名为 `unit-test` 的 job。
- 两份 CI 配置调用相同 npm scripts。
- CI 运行确定性机制 demo。
- GitHub Actions 包含构建 Windows x64 二进制的 `windows-latest` job。
- GitHub Actions 运行离线测试、确定性 demo、Docker 构建、Windows x64 二进制构建和 artifact 上传。
- `.gitlab-ci.yml` 的 `unit-test` job 运行相同的离线测试和确定性 demo。
- NJU GitLab 共享 runner 不支持 privileged Docker-in-Docker，因此 Docker 构建由 GitHub Actions 覆盖。
- Windows 二进制 artifact 由 GitHub Actions 生成。
- CI 不访问真实 LLM API。
- CI 不需要真实凭据。
- CI/CD 运行 URL、commit hash、artifact 名称和最终状态记录在交付文档中。

## 16. 测试策略

所有核心测试使用 `ScriptedMockLLM`，必须在无网络、无真实 LLM 凭据的情况下通过。

### 16.1 单元测试

单元测试覆盖：

- `LLMProvider` contract 测试。
- 带输入断言的 mock 脚本消费。
- 动作解析。
- 工具分发。
- 工作区路径边界。
- 危险命令分类。
- `GovernanceDecision` 状态。
- 审批状态转换。
- 反馈分类。
- 重试策略。
- 无进展检测器。
- Memory JSON 读写。
- 配置 schema 校验。
- 使用 test double 的 CredentialStore 行为。

### 16.2 集成测试

集成测试使用 `ScriptedMockLLM` 运行完整循环并验证：

- action -> governance -> tool -> feedback -> reinjection -> next decision -> explicit done -> stop reason。
- 危险动作不会进入工具执行。
- 若反馈未重新注入，mock 输入断言会失败。
- 重复无效动作触发无进展终止。
- 需要审批的动作会停止，可批准并恢复同一运行。
- 审批拒绝记录反馈并停止。

### 16.3 Provider 测试

OpenAI-compatible Provider 测试只使用 mock HTTP transport，验证请求转换、响应转换、固定 timeout 处理和基础错误标准化。CI 不调用真实 LLM API。

### 16.4 机制演示

CLI demo 必须确定性展示：

- 护栏拦截。
- 反馈驱动修正。
- 无进展终止。
- 最小审批 approve/reject 流程。
- 主要反馈机制。

### 16.5 WebUI 验证

WebUI 验证检查 UI 是否调用同一 `HarnessCore` API，并在本地与 mock-only 部署模式下显示运行状态、轨迹、反馈分类、停止原因和待审批状态。

## 17. 验收标准

满足以下条件时，V0 通过验收：

- 最终交付仓库包含 `SPEC.md`、`PLAN.md`、`SPEC_PROCESS.md`、`AGENT_LOG.md`、README、源代码、测试、CI 配置和分发说明。
- Harness core 自主实现 agent 主循环，不依赖现成 agent 框架的循环。
- `npm test` 或文档中的等价命令在无网络、无真实 LLM 凭据时通过。
- 核心机制可使用 `ScriptedMockLLM` 测试。
- `ScriptedMockLLM` 输入断言证明在返回修正动作前，反馈已存在于上下文。
- CLI 机制 demo 产生稳定、可重复结果。
- 危险动作在工具执行前被阻止或暂停。
- 治理不依赖 LLM，也不执行工具。
- `GovernanceDecision.kind` 仅限 `allow`、`deny` 和 `requires_approval`。
- 命令超时表示为 `ToolResult.status = timeout` 和 `FeedbackResult.classification = timeout`。
- 运行预算退出表示为 `RunStopReason.max_rounds` 或 `RunStopReason.wall_clock_budget_exceeded`。
- 通过的测试结果只是反馈；只有后续显式 `done` 才完成运行。
- `run_tests` 只执行配置的 `testCommand`；lint 与 typecheck 可包含其中，但不作为 V0 独立 sensor。
- 最小审批流程支持 approve、reject 和 resume 语义。
- 治理结果以结构化 `GovernanceDecision` 写入轨迹。
- 反馈分类是确定性的，并注入下一轮上下文。
- 无进展终止是确定性的。
- fingerprint 排除 timestamp、run id 等不稳定字段。
- `AgentDecision.raw` 在轨迹存储前脱敏。
- CLI 与 WebUI 使用同一 `HarnessCore` API 和轨迹数据。
- WebUI 支持本地使用和公网 mock-only 部署。
- 凭据管理支持操作系统钥匙串 set、status、update 与 clear 流程；配置只保存 `credentialRef`。
- OpenAI-compatible Provider 协议转换通过 mock HTTP transport 测试。
- GitHub Actions 与 GitLab CI 调用相同离线 npm scripts，且 GitLab 包含 `unit-test`。
- 最终 GitHub Actions 与 NJU GitLab CI 均通过。
- CI/CD 运行 URL、commit hash、artifact 名称和最终状态均已记录。
- 主要分发是经过测试的单文件 Windows x64 可执行程序。
- Docker 是附加 Linux 运行与 Render 部署路径，不是主要分发产物。
- README 包含公网 WebUI URL 和评审者快速开始指南。
- README 列出直接第三方依赖、用途和许可证。
- `REFLECTION.md` 是学生本人撰写的 1500–2500 中文字报告；开发 agent 只能创建骨架和问题提示。
- 列为非目标的能力不属于 V0 验收条件。

## 18. 风险

- 真实 Provider 工作可能导致范围膨胀，分散对确定性 Harness 机制的投入。缓解：保持真实 Provider 为实验性，CI 全程离线。
- CredentialStore 集成可能具有平台差异。缓解：原生 Windows x64 目标必须支持操作系统钥匙串，容器和开发路径保留环境变量/`.env` 回退。
- WebUI 可能膨胀为完整产品界面。缓解：将其保持为 `HarnessCore` 上的轻量本地与 mock-only 部署可视化外壳。
- 反馈分类可能变得模糊。缓解：要求稳定 classification、稳定摘要、带输入断言的 mock 脚本和确定性测试。
- 治理可能与工具执行耦合。缓解：治理只负责纯策略判断和审批状态转换。
- 记忆可能膨胀为 RAG。缓解：记忆仅限本地 JSON `project_notes` 与 `checkpoints`。

## 19. 流程与冷启动验证

本 SPEC 获批后，由 `writing-plans` 生成 `PLAN.md`。在 `SPEC.md` 与 `PLAN.md` 都完成并获批前，不得开始实现。

正式实现前，必须由一个不同的全新 agent 在不使用先前对话历史或记忆的情况下，仅依据 `SPEC.md` 与 `PLAN.md` 尝试 1–2 个任务。所有困惑、错误理解或阻塞都必须记录在 `SPEC_PROCESS.md` 中，并据此修订 SPEC 或 PLAN 后再继续实现。