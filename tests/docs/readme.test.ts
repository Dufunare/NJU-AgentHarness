import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readProjectFile(file: string): Promise<string> {
  return readFile(path.join(root, file), "utf8");
}

describe("README 交付文档", () => {
  test("记录面向评审者的安装、操作、安全、分发、部署和证据链接", async () => {
    const readme = await readProjectFile("README.md");

    for (const heading of [
      "## 评审者快速开始",
      "## 项目概述",
      "## 安装",
      "## CLI 命令参考",
      "## 演示场景",
      "## 配置",
      "## WebUI",
      "## 安全边界",
      "## 测试",
      "## 分发",
      "## 部署",
      "## CI 与交付证据",
      "## 第三方依赖与许可证",
      "## 目录结构",
      "## 已知限制",
    ]) {
      expect(readme).toContain(heading);
    }

    // 包含真实 Render URL，而不是占位符。
    expect(readme).toContain("https://nju-agentharness-demo.onrender.com/");

    // CLI 命令参考。
    for (const cmd of [
      "harness run",
      "harness demo",
      "harness trace",
      "harness config validate",
      "harness provider check",
      "harness provider credential set",
      "harness provider credential status",
      "harness provider credential clear",
      "harness approve",
      "harness reject",
    ]) {
      expect(readme).toContain(cmd);
    }

    // 演示场景。
    for (const scenario of ["guardrail-block", "feedback-correction", "no-progress", "approval-flow"]) {
      expect(readme).toContain(scenario);
    }

    // WebUI 与 API。
    expect(readme).toContain("/api/run-demo");
    expect(readme).toContain("/healthz");

    // 分发。
    expect(readme).toContain("nju-agent-harness-win-x64");
    expect(readme).toContain("未签名");

    // 安全与离线测试。
    expect(readme).toContain("npm ci");
    expect(readme).toContain("npm run ci:offline");

    // 证据链接。
    expect(readme).toContain("docs/verification/ci.md");
    expect(readme).toContain("docs/verification/render.md");
    expect(readme).toContain("docs/verification/final-checklist.md");
  });

  test("列出直接运行时依赖、用途和许可证列", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).toContain("| 依赖 | 用途 | 许可证 |");
    for (const dependency of ["@fastify/static", "commander", "dotenv", "fastify", "keytar", "zod"]) {
      expect(readme).toContain(`| \`${dependency}\` |`);
    }
  });
});

describe("最终交付证据文档", () => {
  test("render.md 包含真实 Render URL、健康检查、场景、审批和非法输入证据", async () => {
    const render = await readProjectFile("docs/verification/render.md");

    expect(render).toContain("https://nju-agentharness-demo.onrender.com/");
    expect(render).toContain("/healthz");
    expect(render).toContain("guardrail-block");
    expect(render).toContain("feedback-correction");
    expect(render).toContain("no-progress");
    expect(render).toContain("approval-flow");
    expect(render).toContain("approve");
    expect(render).toContain("reject");
    expect(render).toContain("invalid_request");
    expect(render).toMatch(/\b200\b/);
    expect(render).toMatch(/\b400\b/);
  });

  test("final-checklist.md 存在并将课程要求映射到证据", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");

    expect(checklist).toContain("PASS");
    expect(checklist).toContain("SPEC.md");
    expect(checklist).toContain("PLAN.md");
    expect(checklist).toContain("SPEC_PROCESS.md");
    expect(checklist).toContain("AGENT_LOG.md");
    expect(checklist).toContain("REFLECTION.md");
    expect(checklist).toContain("剩余人工任务");
  });

  test("ci.md 记录真实 CI、产物、Docker 与 Render 证据", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");

    for (const label of [
      "已完成运行时验证的交付候选",
      "候选提交",
      "GitHub Actions Job 证据",
      "NJU GitLab 流水线证据",
      "Release 与 Windows 产物证据",
      "GitHub 与 GitLab 提交一致",
      "Docker 构建",
      "Render 公网 WebUI",
    ]) {
      expect(evidence).toContain(label);
    }

    // 包含真实 URL 与 SHA。
    expect(evidence).toContain("https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454");
    expect(evidence).toContain("https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991");
    expect(evidence).toContain("https://nju-agentharness-demo.onrender.com/");
    expect(evidence).toContain("07e7976942f54db3e0206bde6c1608474b9e92d9");
    expect(evidence).toMatch(/Render.*PASS|Render.*live/);

    // 仍明确禁止虚构证据。
    expect(evidence).toContain("未虚构任何字段");
  });

  test("反思正文已经由学生完成并移除交付占位模板", async () => {
    const reflection = await readProjectFile("REFLECTION.md");
    const hanCharacters = reflection.match(/[\u3400-\u4dbf\u4e00-\u9fff]/g) ?? [];

    expect(reflection).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
    expect(reflection).not.toContain("不得由 agent 代写最终正文");
    expect(hanCharacters.length).toBeGreaterThanOrEqual(1500);
    expect(hanCharacters.length).toBeLessThanOrEqual(2500);
  });
});
