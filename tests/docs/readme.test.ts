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
      "## Project Summary",
      "## Installation",
      "## Running CLI",
      "## WebUI",
      "## Distribution",
      "## Directory Structure",
      "## Security Boundaries",
      "## Deployment",
      "## Third-party Dependencies and Licenses",
      "## CI and Delivery Evidence",
    ]) {
      expect(readme).toContain(heading);
    }

    expect(readme).toContain("Temporary public mock-only WebUI URL:");
    expect(readme).toContain("FINAL_DELIVERY_REQUIRED");
    expect(readme).toContain("docs/verification/ci.md");
    expect(readme).toContain("unsigned");
    expect(readme).toContain("npm ci");
    expect(readme).toContain("npm run ci:offline");
    expect(readme).toContain("harness demo guardrail-block");
  });

  test("lists direct runtime dependencies with purpose and license columns", async () => {
    const readme = await readProjectFile("README.md");

    expect(readme).toContain("| Dependency | Purpose | License |");
    for (const dependency of ["@fastify/static", "commander", "dotenv", "fastify", "keytar", "zod"]) {
      expect(readme).toContain(`| \`${dependency}\` |`);
    }
  });
});

describe("final delivery evidence document", () => {
  test("requires real CI, artifact, Docker, and Render evidence before final delivery", async () => {
    const evidence = await readProjectFile("docs/verification/ci.md");

    for (const label of [
      "Verified GitHub Delivery Evidence",
      "GitHub Actions run URL",
      "Tested commit",
      "NJU GitLab pipeline URL or screenshot reference",
      "Final delivery commit hash",
      "Final GitHub Actions status",
      "GitHub Actions artifact name",
      "Docker build",
      "Render public WebUI URL",
    ]) {
      expect(evidence).toContain(label);
    }

    expect(evidence).toContain("FINAL_DELIVERY_REQUIRED");
    expect(evidence).toContain("must not be replaced with invented URLs");
  });

  test("keeps the reflection body student-authored", async () => {
    const reflection = await readProjectFile("REFLECTION.md");

    expect(reflection).toContain("1500-2500");
    expect(reflection).toContain("student-authored");
    expect(reflection).toContain("Agent may not write the final body");
  });
});
