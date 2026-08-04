import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readProjectFile(file: string): Promise<string> {
  return readFile(path.join(root, file), "utf8");
}

describe("Docker public demo packaging", () => {
  test("builds the Node 22 Linux x64 web service in mock-only mode", async () => {
    const dockerfile = await readProjectFile("Dockerfile");

    expect(dockerfile).toMatch(/FROM --platform=linux\/amd64 node:22(?:[\w.-]*)/);
    expect(dockerfile).toContain("npm ci");
    expect(dockerfile).toContain("npm run build");
    expect(dockerfile).toContain("MOCK_ONLY=true");
    expect(dockerfile).toMatch(/EXPOSE\s+3000/);
    expect(dockerfile).toContain("npm run start:web");
    expect(dockerfile).not.toContain("demo guardrail-block");
  });

  test("configures a single Render Docker web service in mock-only mode", async () => {
    const renderConfig = await readProjectFile("render.yaml");

    expect(renderConfig).toMatch(/services:/);
    expect(renderConfig).toMatch(/type:\s*web/);
    expect(renderConfig).toMatch(/env:\s*docker/);
    expect(renderConfig).toMatch(/numInstances:\s*1/);
    expect(renderConfig).toMatch(/key:\s*MOCK_ONLY\s*\n\s*value:\s*["']?true["']?/);
  });

  test("provides deterministic Docker smoke commands for the health and predefined demo APIs", async () => {
    const smokeScript = await readProjectFile("scripts/docker-smoke.sh");

    expect(smokeScript).toContain("docker build");
    expect(smokeScript).toMatch(/docker run[\s\S]*-e PORT=/);
    expect(smokeScript).toContain("/healthz");
    expect(smokeScript).toContain("/api/run-demo");
    expect(smokeScript).toContain('"scenarioId":"guardrail-block"');
  });
});
