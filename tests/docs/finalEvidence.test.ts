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

describe("final delivery evidence — README", () => {
  test("contains all required evaluator and submission links", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).toContain(GH_REPO);
    expect(readme).toContain(GL_REPO);
    expect(readme).toContain(RELEASE);
    expect(readme).toContain(WEBUI);
    expect(readme).toContain(GH_RUN);
    expect(readme).toContain(GL_PIPELINE);
    expect(readme).toContain(CANDIDATE);
  });

  test("provider check is described as mock/credential readiness, not network reachability", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).not.toMatch(/reachable and configured correctly/);
    expect(readme).toMatch(/check.*mock|mock.*readiness|credential.*availability/);
  });

  test("credentialRef is described as the exact env/`.env` key, not a transformed prefix", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).not.toContain("<REF>_API_KEY");
    expect(readme).toMatch(/credentialRef.*exact|exact.*key|precise.*string|OPENAI_API_KEY/);
  });

  test("openai_compatible config uses flat llm fields, not nested llm.openaiCompatible", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).not.toContain("llm.openaiCompatible");
    expect(readme).toContain("llm.baseUrl");
    expect(readme).toContain("llm.credentialRef");
  });
});

describe("final delivery evidence — ci.md", () => {
  test("records candidate SHA, GitHub run, GitLab pipeline, and commit match", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");

    expect(evidence).toContain(CANDIDATE);
    expect(evidence).toContain(GH_RUN);
    expect(evidence).toContain(GL_PIPELINE);
    expect(evidence).toContain("PASS");
    expect(evidence).toContain("unit-test");
    expect(evidence).toContain("commit match");
    expect(evidence).toContain(RELEASE);
    expect(evidence).toContain(WEBUI);
  });

  test("does not contain stale feature/delivery or placeholder evidence", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");

    expect(evidence).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
    expect(evidence).not.toMatch(/feature\/delivery/);
    expect(evidence).not.toMatch(/b7102c9/);
    expect(evidence).not.toMatch(/135a858/);
  });
});

describe("final delivery evidence — render.md", () => {
  test("contains Render deploy SHA, branch, and live status", async () => {
    const render = await readProjectFile("docs/verification/render.md");

    expect(render).toContain(CANDIDATE);
    expect(render).toContain("main");
    expect(render).toContain("live");
    expect(render).toContain(WEBUI);
  });

  test("does not contain stale placeholders", async () => {
    const render = await readProjectFile("docs/verification/render.md");

    expect(render).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
  });
});

describe("final delivery evidence — final-checklist.md", () => {
  test("records GitLab PASS, candidate PASS, Release, and Render SHA", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");

    expect(checklist).toContain("317991");
    expect(checklist).toContain(CANDIDATE);
    expect(checklist).toContain("1.0");
    expect(checklist).toContain("PASS");
  });

  test("does not contain stale Run #20 or test count references", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");

    expect(checklist).not.toMatch(/Run #20/);
    expect(checklist).not.toMatch(/214 tests/);
    expect(checklist).not.toMatch(/213 tests/);
    expect(checklist).not.toMatch(/26\/28/);
    expect(checklist).not.toMatch(/5 PRs/);
  });

  test("only REFLECTION remains PENDING among final deliverables", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");

    // At least one PASS row exists
    expect(checklist).toMatch(/PASS/);
    // REFLECTION is still PENDING
    expect(checklist).toMatch(/REFLECTION.*PENDING|PENDING.*REFLECTION/);
  });
});

describe("final delivery evidence — no stale placeholders", () => {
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
    test(`${file} does not contain FINAL_DELIVERY_REQUIRED`, async () => {
      const content = await readProjectFile(file);
      expect(content).not.toMatch(/FINAL_DELIVERY_REQUIRED/);
    });
  }
});

describe("final delivery evidence — REFLECTION.md", () => {
  test("still requires student-authored body", async () => {
    const reflection = await readProjectFile("REFLECTION.md");

    expect(reflection).toContain("1500-2500");
    expect(reflection).toContain("student-authored");
    expect(reflection).toContain("Agent may not write the final body");
  });
});