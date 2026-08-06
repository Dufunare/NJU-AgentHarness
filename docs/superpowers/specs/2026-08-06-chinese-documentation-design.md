# 项目文档中文化设计

## 背景

当前仓库的实现、验证与交付证据已经完成，但项目自有文档仍以英文为主。为方便课程教师、助教和中文读者审阅，本轮在独立分支中将项目自有文档统一翻译为中文，同时保持所有机器可读内容、外部证据和技术标识不变。

## 目标

将下列项目自有文档的叙述性内容完整翻译为中文：

- `README.md`
- `SPEC.md`
- `PLAN.md`
- `SPEC_PROCESS.md`
- `AGENT_LOG.md`
- `docs/verification/ci.md`
- `docs/verification/render.md`
- `docs/verification/final-checklist.md`
- `REFLECTION.md` 中的标题、说明与提纲

同时更新依赖英文标题或英文句子的文档测试，使测试继续验证相同的事实和边界。

## 明确不在范围内

- 不修改 `docs/reference/` 下的课程原始要求。
- 不修改 `src/`、`tests/` 中与文档断言无关的实现代码。
- 不修改 CI、Docker、Render、Release 或 Provider 行为。
- 不代写 `REFLECTION.md` 的学生反思正文。
- 不翻译命令、路径、文件名、URL、commit SHA、API 路径、JSON 字段、配置键、环境变量和代码标识符。

## 翻译原则

1. **事实不变**：不得更改状态、数字、时间、SHA、URL、测试结果或证据来源。
2. **术语一致**：保留 `Harness`、`LLM`、`WebUI`、`API`、`CLI`、`TDD`、`GitHub`、`GitLab`、`Render`、`Docker`、`Superpowers` 等常用技术术语；首次出现时可给出中文解释。
3. **代码原样保留**：代码块、行内代码、命令、路径、配置字段和返回值不翻译。
4. **历史语义不重写**：`SPEC_PROCESS.md` 与 `AGENT_LOG.md` 仅翻译表达，不改变当时的过程、结论或时间顺序。
5. **人工边界不变**：`REFLECTION.md` 继续明确正文必须由学生本人撰写。
6. **可审计性不下降**：README 和验证文档中的所有证据链接与候选 SHA 必须保持可见。

## 文档结构策略

采用“原地替换中文叙述”的方式，而不是新增一套平行中文文件。原因：

- 避免中英文双份文档长期漂移；
- 保持课程要求中的固定文件名不变；
- 教师打开仓库即可直接看到中文内容；
- 文档测试只需同步标题和叙述性断言，不改变验证目标。

## 分批实施

### 第一批：面向评审者的入口文档

- `README.md`
- `docs/verification/ci.md`
- `docs/verification/render.md`
- `docs/verification/final-checklist.md`

这一批优先保证课程评审路径、证据链接和最终状态清晰。

### 第二批：设计与计划文档

- `SPEC.md`
- `PLAN.md`
- `SPEC_PROCESS.md`

保持章节编号、任务编号、依赖关系、提交 SHA 和历史决策不变。

### 第三批：过程日志与反思骨架

- `AGENT_LOG.md`
- `REFLECTION.md` 的非正文部分

只翻译日志叙述和提纲，不生成学生反思内容。

### 第四批：测试与一致性验证

- 更新 `tests/docs/readme.test.ts`
- 更新 `tests/docs/finalEvidence.test.ts`
- 扫描残留英文标题、过期占位符和被误翻译的技术标识
- 运行完整测试、构建和确定性 demo

## 验收标准

1. 范围内文档的标题、段落、表头、说明和清单均为中文。
2. 所有代码块、命令、路径、URL、SHA、API 字段与配置键保持原样。
3. `docs/reference/` 没有任何改动。
4. `REFLECTION.md` 仍包含“正文由学生本人撰写”的明确约束，正文占位不被 AI 填写。
5. 文档测试通过，完整测试和构建通过。
6. 中文化分支通过 GitHub Actions 后，以 Draft PR 提交，不自动合并。

## 风险与对策

- **风险：技术标识被误翻译。** 对策：对代码块和行内代码执行逐项检查，并通过测试锁定关键字符串。
- **风险：历史记录语义改变。** 对策：逐段翻译，不合并、不删减历史条目。
- **风险：长文档翻译遗漏。** 对策：按文件分批提交，使用英文残留扫描和章节清单复核。
- **风险：文档测试因标题变化失效。** 对策：先更新断言为中文标题，再运行完整文档测试。
