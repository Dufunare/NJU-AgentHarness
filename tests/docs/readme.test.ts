import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readProjectFile(file: string): Promise<string> {
  return readFile(path.join(root, file), "utf8");
}

describe("README delivery documentation", () => {
  test("documents evaluator-facing setup, operation, security, distribution, deployment, and evidence links", async () => {
    const readme = await readProjectFile("README.md");

    for (const heading of [
      "评审者快速开始",
      "项目概述",
      "安装",
      "CLI 命令参考",
      "Demo 场景",
      "配置",
      "WebUI",
      "安全边界",
      "测试",
      "分发",
      "部署",
      "CI 和交付证据",
      "第三方依赖与许可证",
      "目录结构",
      "已知限制",
    ]) {
      expect(readme).toContain(heading);
    }

    expect(readme).toContain("https://nju-agentharness-demo.onrender.com/");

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

    for (const scenario of ["guardrail-block", "feedback-correction", "no-progress", "approval-flow"]) {
      expect(readme).toContain(scenario);
    }

    expect(readme).toContain("/api/run-demo");
    expect(readme).toContain("/healthz");
    expect(readme).toContain("nju-agent-harness-win-x64");
    expect(readme).toContain("unsigned");
    expect(readme).toContain("npm ci");
    expect(readme).toContain("npm run ci:offline");
  });
});

describe("final delivery evidence documents", () => {
  test("render and CI evidence documents contain final evidence", async () => {
    const render = await readProjectFile("docs/verification/render.md");
    const ci = await readProjectFile("docs/verification/ci.md");

    expect(render).toContain("https://nju-agentharness-demo.onrender.com/");
    expect(render).toContain("/healthz");
    expect(render).toContain("guardrail-block");
    expect(render).toContain("feedback-correction");
    expect(render).toContain("approval-flow");

    expect(ci).toContain("07e7976942f54db3e0206bde6c1608474b9e92d9");
    expect(ci).toContain("https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454");
    expect(ci).toContain("https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991");
    expect(ci).toContain("PASS");
  });

  test("keeps reflection student-authored", async () => {
    const reflection = await readProjectFile("REFLECTION.md");

    expect(reflection).toContain("1500–2500");
    expect(reflection).toContain("学生本人");
    expect(reflection).toContain("不得撰写最终正文");
  });
});
