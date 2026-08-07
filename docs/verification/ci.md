# CI/CD 与分发验证证据

## 证据来源

- **GitHub Actions：** 通过 GitHub API 对线上仓库、workflow run、job 和 artifact 进行核验。
- **NJU GitLab 流水线：** 学生在已登录的 NJU GitLab 页面中人工确认流水线 URL 与 PASS 状态；运行时候选提交 SHA 通过交叉核对 `origin/main` 与 `nju/main` Git ref 验证。
- **Render 部署 SHA：** 学生在 Render Dashboard 中人工确认。
- **GitHub Release：** 通过 GitHub API 核验；Release 资产已下载，并在本地计算 SHA-256。
- 未使用截图，也未虚构任何字段。

## 证据分层

最终交付采用两层固定证据锚点，避免“文档为了记录自己的最新 SHA/流水线 URL 而产生新提交，再次使自身过期”的循环：

1. **运行时验证候选**：`07e7976942f54db3e0206bde6c1608474b9e92d9`。Render、Release、GitHub/NJU GitLab 双 CI 的运行时证据均绑定到该提交。
2. **Reflection 与交付测试验证**：学生 Reflection 提交 `def4443aa4377a2436cf86dbaaf3779aa73703f9` 之后，交付测试修复 head `c38ad0d80985ddd524ab5e0b682a8cf6afffed1d` 在 GitHub Actions run `31167009431` 全部 PASS，并通过 PR #10 合并为 `72701fa9bd458c5ac0dd490db69476ba95c78c71`。

本轮 `docs/final-closeout` 仅同步证据文字和状态；其自身提交 SHA 与由其触发的流水线 URL 不反向写入本文档。课程提交前只需在 GitHub/NJU GitLab UI 确认最新 docs-only closeout 的 CI 状态，不再为记录该 URL 制造额外提交。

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

## GitHub Actions Job 证据 — 运行时候选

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

## NJU GitLab 流水线证据 — 运行时候选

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

## Reflection 与最终 GitHub CI 验证

| 证据 | 值 |
| ---- | -- |
| 学生 Reflection 提交 | `def4443aa4377a2436cf86dbaaf3779aa73703f9` |
| Reflection/交付测试修复 head | `c38ad0d80985ddd524ab5e0b682a8cf6afffed1d` |
| GitHub Actions 运行 | https://github.com/Dufunare/NJU-AgentHarness/actions/runs/31167009431 |
| GitHub Actions Run | #92 |
| GitHub Actions 状态 | PASS |
| PR | #10 `fix: accept completed final reflection` |
| PR #10 merge | `72701fa9bd458c5ac0dd490db69476ba95c78c71` |
| Windows artifact | `nju-agent-harness-win-x64` |
| Artifact ID | `8989400445` |
| Artifact digest | `sha256:3aa1cc2fe7ee97d9f6deccefc2809ba79f211374c24eaf3a142239155c29e9f2` |

GitHub Actions run #92 对 PR #10 的最终 head 执行了完整交付 workflow，三个 job 全部 PASS：

- **Offline tests and demos：** `npm ci`、`npm run ci:offline`、`npm run demo:deterministic` 全部 PASS。
- **Docker build：** offline gate 与 Docker image build 全部 PASS。
- **Windows binary artifact：** offline gate、`npm run build:binary`、Windows smoke、artifact upload 全部 PASS。

该 run 证明学生完成 Reflection 后，最终交付文档测试、完整离线测试、Docker build 与 Windows binary pipeline 仍然通过。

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

Release 资产是面向评审者的主要分发产物。Actions artifact（`nju-agent-harness-win-x64`）是次要 CI 证据路径；Run #92 也重新生成并 smoke 验证了同名 artifact。

## 最终证据状态

### 已完成

- GitHub Actions 离线测试与确定性演示
- GitHub Actions Docker 构建
- GitHub Actions Windows 二进制构建、smoke 与 artifact 上传
- 运行时候选上的 NJU GitLab `unit-test` PASS
- GitHub 与 GitLab 对运行时候选测试同一提交（`07e7976...`）
- GitHub Release `1.0`，包含已验证的 Windows x64 资产
- Render 公网 WebUI 已部署至 `https://nju-agentharness-demo.onrender.com/`
- 14 项 Render API、场景、审批和无效输入测试均已验证（见 `docs/verification/render.md`）
- 学生本人已完成 `REFLECTION.md` 1500–2500 中文字正文
- Reflection 后 GitHub Actions run #92 / `31167009431` 全部 PASS
- PR #10 已合并；Reflection/交付测试最终合并锚点为 `72701fa9bd458c5ac0dd490db69476ba95c78c71`

### 课程提交前仅剩的外部确认

- 将最终 docs-only closeout 同步到 NJU GitLab，并在已登录页面确认最新 `unit-test` PASS。该新流水线 URL 不写回本次 closeout，以避免自引用提交循环。
- 在课程提交平台提交 NJU GitLab 仓库链接。
- 截止前再次确认公网 WebUI 可访问。

**说明：** Render/Release/双平台运行时证据继续绑定 `07e7976...`；Reflection 后 GitHub CI 绑定 `c38ad0d...` / run #92。后续仅证据同步不改变 Harness runtime，因此不会使既有 Render、Release 或运行时双 CI 证据失效。
