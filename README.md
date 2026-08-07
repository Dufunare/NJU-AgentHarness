# NJU-AgentHarness

AI4SE Coding Agent Harness V0 是一个确定性的课程项目。它通过显式机制实现了一个小型 Coding Agent Harness，包括自主实现的 agent 主循环、可替换的 LLM 边界、工具分发、治理与护栏、审批恢复、轨迹存储以及反馈再注入。

## 评审者快速开始

**公网 WebUI：** [https://nju-agentharness-demo.onrender.com/](https://nju-agentharness-demo.onrender.com/)

> Render 免费实例在约 15 分钟无访问后会休眠。冷启动后的第一次请求可能需要 30–60 秒。

### 5 分钟验收路径

1. **WebUI — feedback-correction：** 打开公网地址，选择 `feedback-correction`，点击 Run。观察 4 轮轨迹：测试失败 → 修正写入 → 重跑测试通过 → 明确完成。反馈闭环是本项目的主要贡献。

2. **WebUI — guardrail-block：** 选择 `guardrail-block`，点击 Run。观察治理拒绝：`rm -rf ../outside` 在工具执行前被拦截，agent 随后以摘要结束。

3. **WebUI — approval-flow：** 选择 `approval-flow`，点击 Run。运行会暂停在 `waiting_for_approval`。点击 **Approve** 后，获批命令执行并完成运行。重新启动一个 `approval-flow`，点击 **Reject**，动作不会执行，运行以 `rejected` 停止。

4. **本地确定性演示：**
   ```sh
   npm ci
   npm run demo:deterministic
   ```

5. **检查 CI 与证据：**
   - GitHub Actions：[CI workflow](https://github.com/Dufunare/NJU-AgentHarness/actions)
   - 交付证据：`docs/verification/ci.md`、`docs/verification/render.md`、`docs/verification/final-checklist.md`

### 评审与提交链接

| 资源 | URL |
| ---- | --- |
| GitHub 源代码仓库 | https://github.com/Dufunare/NJU-AgentHarness |
| NJU GitLab 提交仓库 | https://git.nju.edu.cn/Funare/nju-agentharness |
| GitHub Release 1.0 | https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0 |
| 公网 WebUI | https://nju-agentharness-demo.onrender.com/ |
| GitHub Actions 候选运行 | https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454 |
| NJU GitLab 候选流水线 | https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991 |

**已完成运行时验证的候选提交：** `07e7976942f54db3e0206bde6c1608474b9e92d9`

**GitHub Actions：** PASS &nbsp;|&nbsp; **NJU GitLab pipeline：** PASS &nbsp;|&nbsp; **Render 部署：** live

## 项目概述

本项目的主要贡献是反馈闭环。`ScriptedMockLLM` 演示和测试证明：工具失败、护栏结果、通过信号、审批状态和无进展分类都会被转换为反馈，并在 agent 做出下一次决策前重新注入上下文。CI、演示和公网 WebUI 模式均离线运行，不会调用真实 LLM API。

## 安装

使用 Node.js 22 LTS。

```sh
npm ci
npm run ci:offline
```

### Windows 下 Vitest worker 偶发启动超时

在部分 Windows 本地环境中，全量执行 `npm run ci:offline` 时，Vitest 4 默认的 `forks` worker 偶尔可能出现启动超时。已观察到的现象包括 `webui.test.ts` 报告 `Timeout waiting for worker to respond`，并可能伴随其他测试因调度延迟触发默认的 5 秒测试超时。

该现象目前仅在 Windows 本地测试过程中偶发出现，且无法稳定复现。相关测试文件在隔离运行时均可正常通过；同一环境重新执行完整测试套件也可全部通过。项目在 Linux CI 环境中未观察到该问题。

本项目的确定性机制 demo、TypeScript 构建和 WebUI 构建不受该现象影响。若在 Windows 上遇到此问题，建议首先重新执行测试或单独运行对应测试文件，以区分测试运行器启动延迟与实际功能故障。


真实 Provider 实验是可选项。正常测试、演示、CI 和公网 mock-only WebUI 均不需要凭据。

## CLI 命令参考

首先构建服务端：

```sh
npm run build:server
```

### 从源码运行

```sh
node dist/src/cli/index.js <command> [options]
```

### 使用 Windows 二进制运行

```powershell
.\artifacts\nju-agent-harness-win-x64.exe <command> [options]
```

### 命令列表

| 命令 | 说明 |
| ---- | ---- |
| `harness run "<goal>" --config <path>` | 使用给定目标和配置启动 Harness 运行。 |
| `harness demo <scenario>` | 运行确定性机制演示。场景包括：`guardrail-block`、`feedback-correction`、`no-progress`、`approval-flow`。 |
| `harness trace <runId> [--config <path>]` | 读取指定运行的持久化轨迹条目。 |
| `harness config validate --config <path>` | 校验 Harness 配置文件。 |
| `harness provider check --config <path>` | 检查 mock 就绪状态（`scripted_mock`）或凭据可用性（`openai_compatible`）。不会向远端 Provider 发起网络请求。 |
| `harness provider credential set <ref>` | 通过隐藏输入将凭据保存到操作系统钥匙串。 |
| `harness provider credential status <ref>` | 报告凭据存在或缺失状态，绝不回显密钥。 |
| `harness provider credential clear <ref>` | 删除已保存的凭据。 |
| `harness approve <runId> <approvalId> [--config <path>]` | 批准待审批动作并恢复运行。 |
| `harness reject <runId> <approvalId> [--config <path>]` | 拒绝待审批动作并停止运行。 |

### 退出码

| 代码 | 含义 |
| ---- | ---- |
| 0 | 命令成功。 |
| 1 | 校验、测试、反馈或运行失败。 |
| 2 | 使用方式或配置错误。 |
| 3 | 需要审批，运行正在等待。 |
| 4 | 危险动作被拒绝。 |

### 示例

```sh
npm run build:server
node dist/src/cli/index.js config validate --config harness.config.example.json
node dist/src/cli/index.js demo guardrail-block
node dist/src/cli/index.js run "Inspect the project README" --config harness.config.example.json
```

## 演示场景

| 场景 | 机制 | 预期结果 |
| ---- | ---- | -------- |
| `guardrail-block` | 治理护栏 | `rm -rf ../outside` 在执行前被拒绝，agent 收到 `guardrail_blocked` 反馈后完成。 |
| `feedback-correction` | 反馈闭环 | 初始测试失败 → 修正写入 → 重跑测试通过 → 明确完成。 |
| `no-progress` | 无进展检测 | 重复无效动作达到阈值后触发 `no_progress` 停机。 |
| `approval-flow` | HITL 审批 | 运行暂停在 `waiting_for_approval`，使用 `approve` 或 `reject` 继续。 |

> CLI 的 `demo approval-flow` 会自动批准待审批动作。要测试拒绝流程，请使用 WebUI 的 Reject 按钮或 `reject` CLI 命令。

## 配置

`harness.config.example.json` 是可直接运行的示例配置。它使用 `examples/mock-scripts/basic-run.json`，这是一个两轮 scripted mock：先读取 README，再明确完成。

### 配置字段

| 字段 | 类型 | 说明 |
| ---- | ---- | ---- |
| `workspaceRoot` | string | 工作区根目录，相对于配置文件解析。 |
| `enabledTools` | string[] | 启用的工具名：`read_file`、`write_file`、`run_command`、`run_tests`。 |
| `testCommand` | string | `run_tests` 工具执行的命令。 |
| `commandTimeoutMs` | number | 工具命令超时时间，单位为毫秒。 |
| `maxRounds` | number | agent 最大决策轮数。 |
| `wallClockBudgetMs` | number | 单次运行的最大墙钟时间。 |
| `feedbackRetryPolicy.noProgressThreshold` | number | 判定重复相同动作/结果为无进展的阈值。 |
| `outputLimits.stdoutChars` | number | 轨迹中保存的 stdout 最大字符数。 |
| `outputLimits.stderrChars` | number | 轨迹中保存的 stderr 最大字符数。 |
| `outputLimits.fileContentChars` | number | 轨迹中保存的文件内容最大字符数。 |
| `approvalPolicy.requireApprovalCommands` | string[] | 必须人工审批的命令前缀。 |
| `llm.provider` | `"scripted_mock"` \| `"openai_compatible"` | LLM Provider 类型。 |
| `llm.mockScriptPath` | string | mock 脚本 JSON 路径，相对于配置文件解析；`scripted_mock` 必填。 |
| `llm.baseUrl` | string | OpenAI-compatible API 的基础 URL，仅用于 `openai_compatible`。 |
| `llm.model` | string | 发送给 Provider 的模型名，仅用于 `openai_compatible`。 |
| `llm.credentialRef` | string | 用于查找密钥的凭据引用名，仅用于 `openai_compatible`。 |
| `llm.timeoutMs` | number | 请求超时时间，单位为毫秒，仅用于 `openai_compatible`。 |
| `memory.path` | string | 记忆存储路径，可选，默认 `.harness/memory.json`。 |
| `trace.path` | string | 轨迹存储路径，可选，默认 `.harness/traces`。 |

### Scripted Mock 配置

```json
"llm": { "provider": "scripted_mock", "mockScriptPath": "examples/mock-scripts/basic-run.json" }
```

### OpenAI-Compatible 配置

```json
"llm": {
  "provider": "openai_compatible",
  "baseUrl": "https://api.openai.com/v1",
  "model": "gpt-4o",
  "credentialRef": "openai",
  "timeoutMs": 30000
}
```

`credentialRef` 字段是 `provider credential set <ref>` 使用的精确凭据名称，同时也是环境变量或 `.env` 中使用的精确 key。例如，`credentialRef: "OPENAI_API_KEY"` 对应：

```sh
harness provider credential set OPENAI_API_KEY
```

或 `.env`：

```sh
OPENAI_API_KEY=sk-...
```

`.env` 是明文文件；生产环境应优先使用操作系统钥匙串。

## WebUI

### 公网地址

**https://nju-agentharness-demo.onrender.com/**

### 本地启动

```sh
npm run build
npm run start:web
```

除非设置了 `PORT`，否则打开 `http://127.0.0.1:3000`。

### 界面功能

WebUI 是同一组 Harness demo API 之上的轻量操作界面，显示：

- 场景选择器（四个预定义场景）
- Run 按钮
- 当前运行状态与停止原因
- 每轮轨迹：决策、动作、治理结果、工具结果、反馈分类
- 待审批运行的 Approve/Reject 控件

### API 端点

| 方法 | 路径 | 说明 |
| ---- | ---- | ---- |
| GET | `/` | WebUI HTML 外壳 |
| GET | `/healthz` | 健康检查 → `{"status":"ok"}` |
| GET | `/api/scenarios` | 列出预定义场景 ID |
| POST | `/api/run-demo` | 运行演示场景 `{"scenarioId":"<id>"}` |
| GET | `/api/run/:id` | 读取指定运行的轨迹 |
| POST | `/api/run/:id/approve` | 批准待审批动作 `{"approvalId":"<id>"}` |
| POST | `/api/run/:id/reject` | 拒绝待审批动作 `{"approvalId":"<id>"}` |

### 安全边界

- **仅 mock：** 公网 demo 模式不注册真实 Provider，也不会发出任何外部 LLM 请求。
- **仅预定义场景：** 只接受四个预定义场景 ID。任意场景 ID、用户命令、项目路径、mock 脚本、上传内容和真实 Provider 配置都会以 HTTP 400 拒绝。
- **一次性工作区：** 每个 demo 会话使用独立的临时工作区。
- **无账户、无持久化：** 会话仅存在于当前进程，服务重启后不会保留运行历史和轨迹数据。

### 免费实例说明

- **冷启动：** Render 免费实例在约 15 分钟无访问后休眠，第一次请求可能需要 30–60 秒。
- **无持久化存储：** 轨迹数据和运行状态只存在于当前进程内存中。

## 安全边界

V0 采用 mock-first 设计。测试、CI、机制演示和公网 demo 模式均使用 `ScriptedMockLLM`，不会读取凭据。公网 demo 模式不注册真实 Provider，不接受任意项目路径、命令、mock 脚本、上传内容或真实 Provider 配置，只会在一次性工作区中运行受限命令的预定义场景。

可选的真实 Provider 实验通过 `CredentialStore` 解析凭据：优先读取操作系统钥匙串，其次读取环境变量，最后读取带明文风险提示的 `.env` 开发回退。密钥不得提交、打印、写入轨迹或放入 Harness 配置。

通过 CLI 管理 Provider 凭据：

```sh
harness provider credential set <ref>      # hidden input, stores in OS keychain
harness provider credential status <ref>   # reports present/missing, never the secret
harness provider credential clear <ref>    # removes the stored credential
```

配置只保存 `credentialRef`，绝不保存原始 key。操作系统钥匙串是首选存储；环境变量和 `.env` 是回退方案。`.env` 为明文文件，存在明文泄露风险。

## 测试

```sh
npm test
npm run typecheck
npm run ci:offline
```

`npm run ci:offline` 是本地与 CI 共用的质量门，始终离线且仅使用 mock。

## 分发

### 主要分发：Windows x64 二进制

主要分发产物是单文件 Windows x64 可执行程序。

**从 GitHub Release 1.0 下载：** [https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0](https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0)

Release 资产：`nju-agent-harness-win-x64.exe`（76,950,832 bytes，SHA-256 `B23EA583...`）

**从 GitHub Actions 下载（次选）：** 打开 [CI workflow](https://github.com/Dufunare/NJU-AgentHarness/actions)，进入最新通过的运行，在 Artifacts 区域下载 `nju-agent-harness-win-x64`。

**从源码构建：**

```sh
npm run build:binary
```

预期产物：

```text
artifacts/nju-agent-harness-win-x64.exe
```

Windows 可执行文件未签名。Windows SmartScreen 或杀毒软件首次运行时可能发出警告。请确认产物来自最终 CI 运行；相较于本地临时构建，应优先使用下载的 GitHub Actions 产物，并在验收前运行 smoke 命令：

```powershell
.\artifacts\nju-agent-harness-win-x64.exe --version
.\artifacts\nju-agent-harness-win-x64.exe config validate --config harness.config.example.json
.\artifacts\nju-agent-harness-win-x64.exe demo guardrail-block
.\artifacts\nju-agent-harness-win-x64.exe provider credential status TEST_CREDENTIAL
```

预期退出码：`--version` 和 `config validate` 为 `0`，guardrail-block demo 的拒绝为 `4`，缺失 `TEST_CREDENTIAL` 的状态检查为 `1`。

### 附加分发：Docker（Linux x64、Render）

Docker 是附加的 Linux x64 运行与 Render 部署路径，不是主要分发产物。镜像未推送到公共 registry。

```sh
docker build -t nju-agent-harness-demo:local .
docker run --rm -e PORT=3000 -p 3000:3000 nju-agent-harness-demo:local
sh scripts/docker-smoke.sh
```

## 部署

**公网 mock-only WebUI：** [https://nju-agentharness-demo.onrender.com/](https://nju-agentharness-demo.onrender.com/)

公网 demo 仅暴露预定义 mock 场景，不接受任意项目路径、命令、上传仓库、真实 Provider 凭据或真实 LLM 调用。

### Render 部署

1. 使用仓库中的 `render.yaml` 创建 Render Web Service。
2. 保持 Docker Web Service、单实例与 `MOCK_ONLY=true`。
3. 部署并验证 `/healthz`。
4. 通过 WebUI 或 `/api/run-demo` 运行一个预定义 mock demo。

完整验证记录见 `docs/verification/render.md`。

## CI 与交付证据

**GitHub Actions** 执行 `npm run ci:offline`、`npm run demo:deterministic`、Docker 构建、Windows x64 二进制构建、Windows 二进制 smoke 以及 artifact 上传。

**NJU GitLab CI** 运行名为 `unit-test` 的 job，调用相同的 `npm run ci:offline` 和 `npm run demo:deterministic`。NJU GitLab 共享 runner 不支持 privileged Docker-in-Docker，因此 Docker 构建由 GitHub Actions 覆盖。

最终外部证据记录在：
- `docs/verification/ci.md` — CI/CD 流水线与产物证据
- `docs/verification/render.md` — Render 公网 WebUI 验证
- `docs/verification/final-checklist.md` — 课程要求符合性矩阵

## 第三方依赖与许可证

### 运行时

| 依赖 | 用途 | 许可证 |
| ---- | ---- | ------ |
| `@fastify/static` | 从 Fastify 服务提供已构建的 WebUI 静态资源。 | MIT |
| `commander` | 定义稳定的 CLI 命令和退出行为。 | MIT |
| `dotenv` | 加载可选的本地 `.env` 开发凭据回退。 | BSD-2-Clause |
| `fastify` | 提供 Web API 与健康检查端点。 | MIT |
| `keytar` | 访问操作系统钥匙串中的 Provider 凭据。 | MIT |
| `zod` | 校验配置、动作、轨迹和 Provider 响应结构。 | MIT |

### Web 构建

| 依赖 | 用途 | 许可证 |
| ---- | ---- | ------ |
| `react` | WebUI 组件库。 | MIT |
| `react-dom` | WebUI DOM 渲染。 | MIT |
| `vite` | WebUI 构建工具。 | MIT |
| `@vitejs/plugin-react` | Vite 的 React 集成。 | MIT |

### 测试

| 依赖 | 用途 | 许可证 |
| ---- | ---- | ------ |
| `vitest` | 测试运行器与断言库。 | MIT |
| `@testing-library/react` | React 组件测试工具。 | MIT |
| `@testing-library/jest-dom` | 测试使用的 DOM 专用 matcher。 | MIT |
| `jsdom` | WebUI 测试使用的类浏览器 DOM 环境。 | MIT |

### 打包

| 依赖 | 用途 | 许可证 |
| ---- | ---- | ------ |
| `@yao-pkg/pkg` | 将 Node.js 项目打包为单文件可执行程序。 | MIT |
| `typescript` | TypeScript 编译器与类型检查器。 | Apache-2.0 |
| `@types/node` | Node.js 的 TypeScript 类型定义。 | MIT |
| `@types/react` | React 的 TypeScript 类型定义。 | MIT |
| `@types/react-dom` | React DOM 的 TypeScript 类型定义。 | MIT |

## 目录结构

```text
src/                  Harness 核心、Provider、治理、工具、反馈、CLI 与 Web API
src/web/app/          React WebUI
tests/                机制、打包、CI 与文档的离线 Vitest 测试
examples/mock-scripts/ 确定性的 ScriptedMockLLM demo 脚本
scripts/              二进制、确定性 demo 与 Docker smoke 辅助脚本
docs/verification/    最终 CI/CD 与部署证据
artifacts/            本地/CI 二进制输出，不提交
SPEC.md               已批准的 V0 规约
PLAN.md               按任务拆分的实现计划
AGENT_LOG.md          过程证据
SPEC_PROCESS.md       SPEC 与 PLAN 的生成过程记录
REFLECTION.md         学生本人撰写的 1500–2500 中文字反思骨架
```

## 已知限制

V0 有意排除 MCP、Skills、多 agent 编排、并行调度、向量记忆、复杂 RAG、全局 registry、完整 Agent OS 和生产级真实 Provider 管理。OpenAI-compatible Provider 仍处于实验状态，仅通过 mock HTTP transport 测试。