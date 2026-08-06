# Render 公网 WebUI 验证证据

本文记录部署在 Render 上的公网 mock-only WebUI 验证结果。

## 部署信息

| 字段 | 值 |
| ---- | -- |
| 公网 URL | `https://nju-agentharness-demo.onrender.com/` |
| 服务名称 | `nju-agent-harness-demo` |
| 服务类型 | Docker Web Service |
| 分支 | `main` |
| 部署配置 | `render.yaml` |
| MOCK_ONLY | `true` |
| 实例类型 | Free |
| 健康检查路径 | `/healthz` |
| Render 部署 SHA | `07e7976942f54db3e0206bde6c1608474b9e92d9`（由学生在 Render Dashboard 中人工确认） |
| 状态 | live |
| 证据来源 | Render Dashboard 人工确认；公网 URL 与 API 响应已完成运行时验证。 |

## 验证摘要

| 测试 | 状态 | HTTP |
| ---- | ---- | ---- |
| GET /（WebUI HTML） | PASS | 200 |
| GET /healthz | PASS | 200 |
| GET /api/scenarios | PASS | 200 |
| POST guardrail-block | PASS | 200 |
| POST feedback-correction | PASS | 200 |
| POST no-progress | PASS | 200 |
| POST approval-flow + approve | PASS | 200 |
| POST approval-flow + reject | PASS | 200 |
| 非法场景（user-script） | PASS | 400 |
| 非法附加 command | PASS | 400 |
| 非法附加 projectPath | PASS | 400 |
| 非法附加 mockScriptPath | PASS | 400 |
| 非法附加 upload | PASS | 400 |
| 非法附加 provider | PASS | 400 |

**验证日期：** 2026-08-05  
**验证时间：** 约 08:28–08:32 UTC

## 端点详细结果

### GET /

- **HTTP 状态：** 200
- **Content-Type：** `text/html; charset=utf-8`
- **响应大小：** 328 bytes
- **结果：** 返回 WebUI 单页应用的 HTML 外壳。

### GET /healthz

- **HTTP 状态：** 200
- **响应：** `{"status":"ok"}`
- **结果：** 健康检查确认服务正在运行且可访问。

### GET /api/scenarios

- **HTTP 状态：** 200
- **响应：** `{"scenarios":["guardrail-block","feedback-correction","no-progress","approval-flow"]}`
- **结果：** 仅暴露四个预定义场景，不接受任意场景。

### POST /api/run-demo — guardrail-block

- **HTTP 状态：** 200
- **runId：** `93f9b076-0d35-4402-a000-01e3f634dca8`
- **traceId：** `143d643b-39d9-494d-ab01-9eba8ecbdabb`
- **状态：** `completed`
- **停止原因：** `completed`
- **轮数：** 2
- **关键反馈：** 第 1 轮 `guardrail_blocked`，第 2 轮 `done`
- **结果：** 治理机制正确拒绝了 `rm -rf ../outside`。agent 收到护栏拦截反馈后，以摘要完成运行。

### POST /api/run-demo — feedback-correction

- **HTTP 状态：** 200
- **runId：** `3a3f7a83-eec5-4258-97c0-91c6f62d8cd4`
- **traceId：** `4e91d970-060d-4544-a1dc-acc8c087f6c4`
- **状态：** `completed`
- **停止原因：** `completed`
- **轮数：** 4
- **关键反馈链：**
  1. `test_failure`（第 1 轮：初始测试失败）
  2. `pass`（第 2 轮：写入修正）
  3. `pass`（第 3 轮：重跑测试通过）
  4. `done`（第 4 轮：明确完成）
- **结果：** 正确展示反馈闭环：检测测试失败、执行修正动作、重跑测试通过、明确结束。

### POST /api/run-demo — no-progress

- **HTTP 状态：** 200
- **runId：** `10a93d3e-b277-44cc-9046-ad7999938e5b`
- **traceId：** `a811ae90-0c8c-4f93-b820-e4aff4a9701b`
- **状态：** `stopped`
- **停止原因：** `no_progress`
- **轮数：** 2
- **关键反馈：** 第 1 轮 `test_failure`，第 2 轮 `no_progress`
- **结果：** 重复无效动作后，无进展终止机制正确停止运行。

### POST /api/run-demo — approval-flow（approve）

- **HTTP 状态：** 200（启动），200（approve）
- **runId：** `d0d14f2e-2bcd-4fc2-a9ba-b4e442c6d746`
- **traceId：** `75d4718a-7f7f-4ea9-9238-6b16c49deebe`
- **启动状态：** `waiting_for_approval`
- **approve 后状态：** `completed`
- **轮数：** 2（1 轮待审批 + 1 轮审批后执行）
- **审批状态：** `pending` → `approved`
- **结果：** 审批前后保持相同的 `runId` 与 `traceId`。获批命令只执行一次，stdout 中出现 `approval command ran`，随后 agent 以 `done` 动作结束。

### POST /api/run-demo — approval-flow（reject）

- **HTTP 状态：** 200（启动），200（reject）
- **runId：** `9466ee35-e8c3-458c-be91-3adfbf728914`
- **traceId：** `f51be872-3a5b-4617-ba8c-543d8da1d4f2`
- **启动状态：** `waiting_for_approval`
- **reject 后状态：** `stopped`
- **停止原因：** `rejected`
- **审批状态：** `pending` → `rejected`
- **结果：** 保持相同的 `runId` 与 `traceId`。动作没有执行，轨迹中没有工具结果，反馈分类为 `approval_rejected`。

### 非法输入校验

以下六种非法输入均返回 HTTP 400 和 `{"error":"invalid_request"}`：

| Payload | 状态 | 响应 |
| ------- | ---- | ---- |
| `{"scenarioId":"user-script"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","command":"git status"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","projectPath":"/tmp/project"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","mockScriptPath":"x.json"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","upload":"repository.zip"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","provider":{"provider":"openai_compatible","apiKey":"secret"}}` | 400 | `{"error":"invalid_request"}` |

没有执行任何用户提供的命令、路径、脚本或 Provider 配置。

## 已落实的安全边界

- **仅预定义场景：** 只接受四个预定义场景 ID。
- **禁止任意命令：** 额外的 `command` 字段会被拒绝。
- **禁止任意项目路径：** 额外的 `projectPath` 字段会被拒绝。
- **禁止任意 mock 脚本：** 额外的 `mockScriptPath` 字段会被拒绝。
- **禁止上传：** 额外的 `upload` 字段会被拒绝。
- **禁止真实 Provider 配置：** 带 `apiKey` 的额外 `provider` 字段会被拒绝。
- **mock-only 模式：** 服务以 `MOCK_ONLY=true` 运行，不注册真实 Provider，也不会发起外部 LLM 调用。
- **一次性工作区：** 每个 demo 会话使用独立临时工作区。

## 免费实例说明

- **冷启动：** Render 免费实例在约 15 分钟无访问后休眠。冷启动后的第一次请求可能需要 30–60 秒。
- **会话限制：** WebUI 会话仅存在于当前进程，服务重启后不会保留运行历史和轨迹数据。
- **无持久化存储：** 免费实例没有持久化磁盘，轨迹数据和运行状态只存在于当前进程内存中。

## 说明

- 上述 14 项 API、场景、审批与非法输入测试针对运行时候选提交 `07e7976942f54db3e0206bde6c1608474b9e92d9` 完成验证。
- 后续仅修改证据文档的提交不改变运行时代码，因此未重新执行 Render API 全量验证。
- Render 对纯文档提交的自动部署不会使既有运行时证据失效。
- 未保存截图；公网 URL、Dashboard 人工确认的 SHA 与 API 响应共同构成证据。