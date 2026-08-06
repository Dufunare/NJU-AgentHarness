# CI/CD 与分发验证证据

## 证据来源

- **GitHub Actions：** 通过 GitHub REST API 对线上仓库进行核验。
- **NJU GitLab 流水线：** 学生在已登录的 NJU GitLab 页面中人工确认了流水线 URL 与 PASS 状态；候选提交 SHA 通过交叉核对 `origin/main` 与 `nju/main` Git ref 验证。
- **Render 部署 SHA：** 学生在 Render Dashboard 中人工确认。
- **GitHub Release：** 通过 GitHub REST API 核验；Release 资产已下载，并在本地计算 SHA-256。
- 未使用截图，也未虚构任何字段。

## 已完成运行时验证的交付候选
