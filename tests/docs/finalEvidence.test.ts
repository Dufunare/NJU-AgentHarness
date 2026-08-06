import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readProjectFile(file: string): Promise<string> {
  return readFile(path.join(root, file), "utf8");
}

const CANDIDATE = "07e7976942f54db3e0206bde6c1608474b9e92d9";
const GH_RUN = "https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454";
const GL_PIPELINE = "https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991";
const RELEASE = "https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0";
const WEBUI = "https://nju-agentharness-demo.onrender.com/";
const GH_REPO = "https://github.com/Dufunare/NJU-AgentHarness";
const GL_REPO = "https://git.nju.edu.cn/Funare/nju-agentharness";

describe("最终交付证据 — README", () => {
  test("保留全部评审与提交链接", async () => {
    const readme = await readProjectFile("README.md");

    for (const value of [GH_REPO, GL_REPO, RELEASE, WEBUI, GH_RUN, GL_PIPELINE, CANDIDATE]) {
      expect(readme).toContain(value);
    }
  });

  test("保留 Provider 就绪检查与扁平配置契约", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).toContain("harness provider check");
    expect(readme).toContain("scripted_mock");
    expect(readme).toContain("openai_compatible");
    expect(readme).not.toContain("llm.openaiCompatible");
    expect(readme).toContain("llm.baseUrl");
    expect(readme).toContain("llm.model");
    expect(readme).toContain("llm.credentialRef");
    expect(readme).toContain("llm.timeoutMs");
  });

  test("credentialRef 使用精确环境变量 key", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).not.toContain("<REF>_API_KEY");
    expect(readme).toContain("OPENAI_API_KEY");
    expect(readme).toContain("credentialRef");
  });
});

describe("最终交付证据 — ci.md", () => {
  test("保留候选提交、双 CI、Release、Docker 与 Render 证据", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");

    for (const value of [CANDIDATE, GH_RUN, GL_PIPELINE, RELEASE, WEBUI]) {
      expect(evidence).toContain(value);
    }
    expect(evidence).toContain("PASS");
    expect(evidence).toContain("unit-test");
    expect(evidence).toContain("Docker");
  });

  test("不包含旧分支证据或交付占位符", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");

    expect(evidence).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
    expect(evidence).not.toMatch(/feature\/delivery/);
    expect(evidence).not.toMatch(/b7102c9/);
    expect(evidence).not.toMatch(/135a858/);
  });
});

describe("最终交付证据 — render.md", () => {
  test("保留部署 SHA、分支、状态、端点和场景证据", async () => {
    const render = await readProjectFile("docs/verification/render.md");

    for (const value of [
      CANDIDATE,
      WEBUI,
      "/healthz",
      "guardrail-block",
      "feedback-correction",
      "no-progress",
      "approval-flow",
      "invalid_request",
    ]) {
      expect(render).toContain(value);
    }
    expect(render).toContain("main");
    expect(render).toContain("live");
    expect(render).toMatch(/\b200\b/);
    expect(render).toMatch(/\b400\b/);
    expect(render).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
  });
});

describe("最终交付证据 — final-checklist.md", () => {
  test("保留课程要求映射和真实外部证据", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");

    for (const value of [
      "SPEC.md",
      "PLAN.md",
      "SPEC_PROCESS.md",
      "AGENT_LOG.md",
      "REFLECTION.md",
      "317991",
      CANDIDATE,
      "1.0",
      "PASS",
      "PENDING",
    ]) {
      expect(checklist).toContain(value);
    }
  });

  test("不包含旧运行和旧测试计数", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");

    expect(checklist).not.toMatch(/Run #20/);
    expect(checklist).not.toMatch(/214 tests/);
    expect(checklist).not.toMatch(/213 tests/);
    expect(checklist).not.toMatch(/26\/28/);
    expect(checklist).not.toMatch(/5 PRs/);
  });
});

describe("最终交付证据 — 无陈旧占位符", () => {
  const files = [
    "README.md",
    "SPEC.md",
    "PLAN.md",
    "SPEC_PROCESS.md",
    "AGENT_LOG.md",
    "docs/verification/ci.md",
    "docs/verification/render.md",
    "docs/verification/final-checklist.md",
  ];

  for (const file of files) {
    test(`${file} 不包含 FINAL_DELIVERY_REQUIRED`, async () => {
      const content = await readProjectFile(file);
      expect(content).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
    });
  }
});

describe("最终交付证据 — REFLECTION.md", () => {
  test("仍要求学生本人撰写正文", async () => {
    const reflection = await readProjectFile("REFLECTION.md");

    expect(reflection).toContain("1500");
    expect(reflection).toContain("2500");
    expect(reflection).toContain("学生本人");
    expect(reflection).toContain("开发 agent 不得撰写最终正文");
    expect(reflection).toContain("FINAL_DELIVERY_REQUIRED");
  });
});
