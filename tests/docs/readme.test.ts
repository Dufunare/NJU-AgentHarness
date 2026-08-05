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
      "## Evaluator Quick Start",
      "## Project Summary",
      "## Installation",
      "## CLI Command Reference",
      "## Demo Scenarios",
      "## Configuration",
      "## WebUI",
      "## Security Boundaries",
      "## Testing",
      "## Distribution",
      "## Deployment",
      "## CI and Delivery Evidence",
      "## Third-party Dependencies and Licenses",
      "## Directory Structure",
      "## Known Limits",
    ]) {
      expect(readme).toContain(heading);
    }

    // Real Render URL present, not a placeholder
    expect(readme).toContain("https://nju-agentharness-demo.onrender.com/");

    // CLI command reference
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

    // Demo scenarios
    for (const scenario of ["guardrail-block", "feedback-correction", "no-progress", "approval-flow"]) {
      expect(readme).toContain(scenario);
    }

    // WebUI and API
    expect(readme).toContain("/api/run-demo");
    expect(readme).toContain("/healthz");

    // Distribution
    expect(readme).toContain("nju-agent-harness-win-x64");
    expect(readme).toContain("unsigned");

    // Security
    expect(readme).toContain("npm ci");
    expect(readme).toContain("npm run ci:offline");

    // Evidence links
    expect(readme).toContain("docs/verification/ci.md");
    expect(readme).toContain("docs/verification/render.md");
    expect(readme).toContain("docs/verification/final-checklist.md");
  });

  test("lists direct runtime dependencies with purpose and license columns", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).toContain("| Dependency | Purpose | License |");
    for (const dependency of ["@fastify/static", "commander", "dotenv", "fastify", "keytar", "zod"]) {
      expect(readme).toContain(`| \`${dependency}\` |`);
    }
  });
});

describe("final delivery evidence documents", () => {
  test("render.md contains real Render URL, health, scenario, approval, and invalid-input evidence", async () => {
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

  test("final-checklist.md exists and maps course requirements to evidence", async () => {
    const checklist = await readProjectFile("docs/verification/final-checklist.md");

    expect(checklist).toContain("PASS");
    expect(checklist).toContain("SPEC.md");
    expect(checklist).toContain("PLAN.md");
    expect(checklist).toContain("SPEC_PROCESS.md");
    expect(checklist).toContain("AGENT_LOG.md");
    expect(checklist).toContain("REFLECTION.md");
    expect(checklist).toContain("Remaining Human Actions");
  });

  test("ci.md records real CI, artifact, Docker, and Render evidence", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");

    for (const label of [
      "Runtime-Verified Delivery Candidate",
      "Candidate commit",
      "GitHub Actions Job Evidence",
      "NJU GitLab Pipeline Evidence",
      "Release and Windows Artifact Evidence",
      "commit match",
      "Docker build",
      "Render public WebUI",
    ]) {
      expect(evidence).toContain(label);
    }

    // Real URLs and SHA are present
    expect(evidence).toContain("https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454");
    expect(evidence).toContain("https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991");
    expect(evidence).toContain("https://nju-agentharness-demo.onrender.com/");
    expect(evidence).toContain("07e7976942f54db3e0206bde6c1608474b9e92d9");
    expect(evidence).toMatch(/Render.*PASS|Render.*live/);

    // Still warns against invented evidence
    expect(evidence).toContain("no fields were invented");
  });

  test("keeps the reflection body student-authored", async () => {
    const reflection = await readProjectFile("REFLECTION.md");

    expect(reflection).toContain("1500-2500");
    expect(reflection).toContain("student-authored");
    expect(reflection).toContain("Agent may not write the final body");
  });
});