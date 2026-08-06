# 项目文档中文化实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**目标：** 将项目自有文档的叙述性内容统一翻译为中文，同时保持技术标识、证据、历史语义和学生反思边界不变。

**实施方式：** 在 `docs/chinese-documentation` 分支原地替换文档正文，按“评审入口 → 设计计划 → 过程日志 → 测试验证”四批推进。每批完成后检查链接、SHA、命令、配置键和 API 字段未被改动。

**技术栈：** Markdown、TypeScript/Vitest 文档断言、GitHub Actions。

## 全局约束

- 不修改 `docs/reference/` 下的课程原始要求。
- 不修改 `src/`、CI、Docker、Render、Release 或 Provider 行为。
- 不代写 `REFLECTION.md` 学生正文。
- 不翻译代码块、命令、路径、URL、commit SHA、API 路径、JSON 字段、配置键、环境变量和代码标识符。
- 保留 `Harness`、`LLM`、`WebUI`、`API`、`CLI`、`TDD`、`GitHub`、`GitLab`、`Render`、`Docker`、`Superpowers` 等技术术语。
- 每次完成声明都以测试或 GitHub Actions 结果为依据。

---

### Task 1：中文化评审入口文档

**文件：**
- 修改：`README.md`
- 修改：`docs/verification/ci.md`
- 修改：`docs/verification/render.md`
- 修改：`docs/verification/final-checklist.md`

- [ ] 翻译标题、段落、表头、说明和清单。
- [ ] 保留所有 URL、SHA、状态、命令、文件名和 API 路径。
- [ ] 检查 GitHub/GitLab/Render/Release 证据仍完整可见。

### Task 2：中文化设计与计划文档

**文件：**
- 修改：`SPEC.md`
- 修改：`PLAN.md`
- 修改：`SPEC_PROCESS.md`

- [ ] 保留章节编号、Task 编号、依赖关系和 commit SHA。
- [ ] 逐段翻译，不删减历史决策或验收标准。
- [ ] 检查所有代码与类型定义保持原样。

### Task 3：中文化过程日志与反思骨架

**文件：**
- 修改：`AGENT_LOG.md`
- 修改：`REFLECTION.md`

- [ ] 翻译日志中的叙述性文本，不改变时间顺序和历史事实。
- [ ] 仅翻译反思标题、说明和提纲。
- [ ] 保留学生正文占位，不生成反思正文。

### Task 4：同步文档测试

**文件：**
- 修改：`tests/docs/readme.test.ts`
- 修改：`tests/docs/finalEvidence.test.ts`

- [ ] 将依赖英文标题或英文说明的断言改为对应中文文本。
- [ ] 保留 URL、SHA、配置字段、命令和状态断言。
- [ ] 增加中文标题存在性与课程原始要求未修改的检查（若现有结构适合）。

### Task 5：一致性扫描与完整验证

- [ ] 扫描范围内文档的英文主标题残留。
- [ ] 检查 `docs/reference/` 无改动。
- [ ] 运行 `npm test -- tests/docs/readme.test.ts tests/docs/finalEvidence.test.ts`。
- [ ] 运行 `npm run typecheck`。
- [ ] 运行 `npm test`。
- [ ] 运行 `npm run ci:offline`。
- [ ] 运行 `npm run demo:deterministic`。
- [ ] 运行 `npm run build`。
- [ ] 运行 `npm run build:binary`。
- [ ] 运行 `git diff --check`。

### Task 6：提交和 PR

- [ ] 将翻译和测试同步提交到 `docs/chinese-documentation`。
- [ ] 创建 Draft PR：`Chinese documentation localization`。
- [ ] 在 PR 中明确不修改运行时代码、不代写 reflection、保留课程原始要求。
- [ ] 等待 GitHub Actions 通过后再由学生决定是否合并。
