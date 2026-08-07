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
const REFLECTION_COMMIT = "def4443aa4377a2436cf86dbaaf3779aa73703f9";
const REFLECTION_CI_HEAD = "c38ad0d80985ddd524ab5e0b682a8cf6afffed1d";
const REFLECTION_MERGE = "72701fa9bd458c5ac0dd490db69476ba95c78c71";
const FINAL_GH_RUN = "https://github.com/Dufunare/NJU-AgentHarness/actions/runs/31167009431";
const RELEASE = "https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0";
const WEBUI = "https://nju-agentharness-demo.onrender.com/";
const GH_REPO = "https://github.com/Dufunare/NJU-AgentHarness";
const GL_REPO = "https://git.nju.edu.cn/Funare/nju-agentharness";

describe("最终交付证据 — README", () => {
  test("包含运行时证据与 Reflection 后 GitHub CI 证据", async () => {
    const readme = await readProjectFile("README.md");

    for (const value of [
      GH_REPO,
      GL_REPO,
      RELEASE,
      WEBUI,
      GH_RUN,
      GL_PIPELINE,
      CANDIDATE,
      REFLECTION_COMMIT,
      REFLECTION_CI_HEAD,
      REFLECTION_MERGE,
      FINAL_GH_RUN,
    ]) {
      expect(readme).toContain(value);
    }
    expect(readme).not.toContain("REFLECTION.md         学生本人撰写的 1500–2500 中文字反思骨架");
  });

  test("Provider check 描述为 mock/credential readiness，而非网络可达性", async () => {
    const readme = await readProjectFile("README.md");
    expect(readme).not.toMatch(/reachable and configured correctly/);
    expect(readme).toMatch(/check.*mock|mock.*readiness|credential.*availability/);
  });

  test("credentialRef 描述为精确 key，而非转换前缀", async () => {
    const readme = await readProjectFile("README.md");
    expect(readme).not.toContain("<REF>_API_KEY");
    expect(readme).toMatch(/credentialRef.*exact|exact.*key|precise.*string|OPENAI_API_KEY/);
  });

  test("openai_compatible 使用扁平 llm 字段", async () => {
    const readme = await readProjectFile("README.md");
    expect(readme).not.toContain("llm.openaiCompatible");
    expect(readme).toContain("llm.baseUrl");
    expect(readme).toContain("llm.credentialRef");
  });
});

describe("最终交付证据 — ci.md", () => {
  test("记录 runtime candidate、双 CI、Reflection GitHub CI、Release 与 Render", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");
    for (const value of [
      CANDIDATE,
      GH_RUN,
      GL_PIPELINE,
      REFLECTION_COMMIT,
      REFLECTION_CI_HEAD,
      REFLECTION_MERGE,
      FINAL_GH_RUN,
      RELEASE,
      WEBUI,
    ]) {
      expect(evidence).toContain(value);
    }
    expect(evidence).toContain("PASS");
    expect(evidence).toContain("unit-test");
    expect(evidence).toContain("GitHub 与 GitLab 提交一致");
  });

  test("不包含旧交付占位符", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");
    expect(evidence).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
    expect(evidence).not.toMatch(/feature\/delivery/);
    expect(evidence).not.toMatch(/b7102c9/);
    expect(evidence).not.toMatch(/135a858/);
  });
});

describe("最终交付证据 — render.md", () => {
  test("记录 Render SHA、branch、live 和 API 证据", async () => {
    const render = await readProjectFile("docs/verification/render.md");
    for (const value of [CANDIDATE, WEBUI, "/healthz", "guardrail-block", "feedback-correction", "no-progress", "approval-flow", "invalid_request"]) {
      expect(render).toContain(value);
    }
    expect(render).toContain("main");
    expect(render).toContain("live");
    expect(render).toMatch(/\b200\b/);
    expect(render).toMatch(/\b400\b/);
  });
});

describe("最终交付证据 — final-checklist.md", () => {
  test("记录课程要求映射、Reflection PASS 和剩余外部 GitLab 门禁", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");
    for (const value of [
      "SPEC.md",
      "PLAN.md",
      "SPEC_PROCESS.md",
      "AGENT_LOG.md",
      "REFLECTION.md",
      "317991",
      CANDIDATE,
      "31167009431",
      "10 个 PR",
      "1.0",
      "PASS",
      "PENDING",
    ]) {
      expect(checklist).toContain(value);
    }
    expect(checklist).toMatch(/REFLECTION\.md.*PASS/);
  });

  test("不包含旧运行或旧测试计数", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");
    expect(checklist).not.toMatch(/Run #20/);
    expect(checklist).not.toMatch(/214 tests/);
    expect(checklist).not.toMatch(/213 tests/);
    expect(checklist).not.toMatch(/26\/28/);
    expect(checklist).not.toMatch(/5 PRs/);
  });
});

describe("最终交付证据 — 无陈旧占位符", () => {
  for (const file of ["README.md", "SPEC.md", "PLAN.md", "SPEC_PROCESS.md", "AGENT_LOG.md", "docs/verification/ci.md", "docs/verification/render.md", "docs/verification/final-checklist.md"]) {
    test(`${file} 不包含 FINAL_DELIVERY_REQUIRED`, async () => {
      const content = await readProjectFile(file);
      expect(content).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
    });
  }
});

describe("最终交付证据 — REFLECTION.md", () => {
  test("包含已完成的学生反思且不再保留交付占位模板", async () => {
    const reflection = await readProjectFile("REFLECTION.md");
    const hanCharacters = reflection.match(/[\u3400-\u4dbf\u4e00-\u9fff]/g) ?? [];

    expect(reflection).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
    expect(reflection).not.toContain("不得由 agent 代写最终正文");
    expect(hanCharacters.length).toBeGreaterThanOrEqual(1500);
    expect(hanCharacters.length).toBeLessThanOrEqual(2500);
  });
});
