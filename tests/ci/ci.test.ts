import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readProjectFile(file: string): Promise<string> {
  return readFile(path.join(root, file), "utf8");
}

describe("dual CI delivery gate", () => {
  test("GitHub Actions runs offline checks, deterministic demos, binary smoke, artifact upload, and Docker build", async () => {
    const workflow = await readProjectFile(".github/workflows/ci.yml");

    expect(workflow).toContain("npm ci");
    expect(workflow).toContain("npm run ci:offline");
    expect(workflow).toContain("npm run demo:deterministic");
    expect(workflow).toContain("windows-latest");
    expect(workflow).toContain("npm run build:binary");
    expect(workflow).toContain("artifacts/nju-agent-harness-win-x64.exe");
    expect(workflow).toContain("actions/upload-artifact");
    expect(workflow).toContain("harness --version");
    expect(workflow).toContain("harness demo guardrail-block");
    expect(workflow).toContain("harness provider credential status TEST_CREDENTIAL");
    expect(workflow).toContain('if ($LASTEXITCODE -ne 0) { exit 1 } # --version');
    expect(workflow).toContain('if ($LASTEXITCODE -ne 0) { exit 1 } # config validate');
    expect(workflow).toContain('if ($LASTEXITCODE -ne 4) { exit 1 } # guardrail-block expected denial');
    expect(workflow).toContain('$credentialStatusExitCode = $LASTEXITCODE');
    expect(workflow).toContain('Expected missing credential exit code 1');
    expect(workflow).toContain("exit 0");
    expect(workflow).toContain("docker build");
  });

  test("NJU GitLab CI exposes unit-test and calls the same offline script plus Docker build", async () => {
    const gitlabCi = await readProjectFile(".gitlab-ci.yml");

    expect(gitlabCi).toMatch(/^unit-test:/m);
    expect(gitlabCi).toContain("npm ci");
    expect(gitlabCi).toContain("npm run ci:offline");
    expect(gitlabCi).toContain("npm run demo:deterministic");
    expect(gitlabCi).toContain("docker build");
    expect(gitlabCi).toContain("DOCKER_HOST: tcp://docker:2375");
    expect(gitlabCi).toContain("DOCKER_TLS_CERTDIR: \"\"");
    expect(gitlabCi).toContain("Windows binary artifact production is covered by GitHub Actions");
  });

  test("Vitest offline suite uses a single worker for deterministic local and CI execution", async () => {
    const config = await readProjectFile("vitest.config.ts");

    expect(config).toContain("fileParallelism: false");
    expect(config).toContain("maxWorkers: 1");
  });
});
