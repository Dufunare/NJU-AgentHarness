# CI/CD 与分发验证证据

## 证据来源

- **GitHub Actions：** 通过 GitHub API（`gh run view` / API）对线上仓库进行核验。
- **NJU GitLab 流水线：** 学生在已登录的 NJU GitLab 页面中人工确认了流水线 URL 与 PASS 状态；候选提交 SHA 通过交叉核对 `origin/main` 与 `nju/main` Git ref 验证。
- **Render 部署 SHA：** 学生在 Render Dashboard 中人工确认。
- **GitHub Release：** 通过 GitHub API（`gh release view` / API）核验；Release 资产已下载，并在本地计算 SHA-256。
- 未使用截图，也未虚构任何字段。

## 已完成运行时验证的交付候选

| 证据 | 值 |
| ---- | -- |
| 候选提交 | `07e7976942f54db3e0206bde6c1608474b9e92d9` |
| GitHub 仓库 | https://github.com/Dufunare/NJU-AgentHarness |
| NJU GitLab 仓库 | https://git.nju.edu.cn/Funare/nju-agentharness |
| GitHub Actions 运行 | https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454 |
| GitHub Actions 状态 | PASS |
| NJU GitLab 流水线 | https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991 |
| NJU GitLab 流水线状态 | PASS |
| GitHub 与 GitLab 提交一致 | YES — `origin/main` 与 `nju/main` 均指向 `07e7976...` |
| GitHub Release | https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0 |
| Render 公网 WebUI | https://nju-agentharness-demo.onrender.com/ |
| Render 部署 SHA | `07e7976942f54db3e0206bde6c1608474b9e92d9` |
| Render 状态 | live |

## GitHub Actions Job 证据

**运行：** https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454  
**Workflow：** CI  
**分支：** `main`  
**提交：** `07e7976942f54db3e0206bde6c1608474b9e92d9`  
**事件：** push  
**结论：** success

| Job | 结果 | 步骤 |
| --- | ---- | ---- |
| 离线测试与演示 | PASS | `npm ci`、`npm run ci:offline`（typecheck + test）、`npm run demo:deterministic` |
| Docker 构建 | PASS | `npm ci`、`npm run ci:offline`、`docker build -t nju-agent-harness-demo:ci .` |
| Windows 二进制产物 | PASS | `npm ci`、`npm run ci:offline`、`npm run build:binary`、smoke、`actions/upload-artifact` |

CI 中的 Windows 二进制 smoke 已确认：

- `--version` → exit 0（`0.1.0`）
- `config validate` → exit 0
- `demo guardrail-block` → exit 4（预期拒绝）
- `provider credential status TEST_CREDENTIAL` → exit 1（预期缺失）

## NJU GitLab 流水线证据

**流水线：** https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991  
**分支：** `main`  
**提交：** `07e7976942f54db3e0206bde6c1608474b9e92d9`  
**流水线状态：** PASS  
**unit-test job：** PASS

流水线 URL 与 PASS 状态由学生在已登录的 NJU GitLab 页面中人工确认。

`unit-test` job 执行：

- `npm ci`
- `npm run ci:offline`
- `npm run demo:deterministic`

Docker 构建由 GitHub Actions 覆盖。NJU GitLab 共享 runner 不支持 privileged Docker-in-Docker，因此 `.gitlab-ci.yml` 的 `unit-test` job 只运行课程要求的离线测试门禁和确定性演示。

## Release 与 Windows 产物证据

**Release：** https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0  
**Tag：** `1.0`  
**目标：** `main`  
**Draft：** no  
**Prerelease：** no

| 证据 | 值 |
| ---- | -- |
| Release 资产名称 | `nju-agent-harness-win-x64.exe` |
| Release 资产大小 | 76,950,832 bytes |
| Release 资产 SHA-256 | `b23ea58335739b5909926bc32fc55c90445fba85d026bdf1b94c1aad54f4936b` |
| 目标平台 | Windows x64 |
| 是否签名 | No（未签名） |
| Smoke 证据 | GitHub Actions Windows job（见上文） |

Release 资产是面向评审者的主要分发产物。同一次运行中的 Actions artifact（`nju-agent-harness-win-x64`）是次要 CI 证据路径。

## 最终证据状态

### 已完成

- GitHub Actions 离线测试与确定性演示
- GitHub Actions Docker 构建
- GitHub Actions Windows 二进制构建、smoke 与 artifact 上传
- NJU GitLab `unit-test` PASS
- GitHub 与 GitLab 测试同一提交（`07e7976...`）
- GitHub Release `1.0`，包含已验证的 Windows x64 资产
- Render 公网 WebUI 已部署至 `https://nju-agentharness-demo.onrender.com/`
- 14 项 Render API、场景、审批和无效输入测试均已验证（见 `docs/verification/render.md`）
- 除 Reflection 外，全部课程要求均已满足（见 `docs/verification/final-checklist.md`）

### 待完成

- 学生本人撰写 `REFLECTION.md` 正文（1500–2500 中文字）
- Reflection 提交后：确认最新 GitHub Actions 与 NJU GitLab `unit-test` 均为 PASS
- 上传课程提交平台

**说明：** 本次仅涉及证据文档的提交晚于已完成运行时验证的候选提交 `07e7976...`。14 项 Render API 场景测试针对 `07e7976...` 完成验证，本次纯文档变更不重新执行这些测试。后续 Render 自动部署纯文档提交不会使既有运行时证据失效。
