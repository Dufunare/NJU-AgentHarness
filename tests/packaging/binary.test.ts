import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, test } from "vitest";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

async function readProjectFile(file: string): Promise<string> {
  return readFile(path.join(root, file), "utf8");
}

describe("Windows binary packaging", () => {
  test("packages the CLI with @yao-pkg/pkg for node22-win-x64 at the release path", async () => {
    const packageJson = JSON.parse(await readProjectFile("package.json")) as { scripts?: Record<string, string>; devDependencies?: Record<string, string>; pkg?: { assets?: string[] } };
    const script = await readProjectFile("scripts/build-binary.mjs");

    expect(packageJson.devDependencies?.["@yao-pkg/pkg"]).toBeDefined();
    expect(packageJson.scripts?.["build:binary"]).toContain("node scripts/build-binary.mjs");
    expect(script).toContain('from "@yao-pkg/pkg"');
    expect(script).toContain("node22-win-x64");
    expect(script).toContain("artifacts/nju-agent-harness-win-x64.exe");
    expect(script).toContain("dist/src/cli/index.js");
    expect(packageJson.pkg?.assets).toContain("examples/mock-scripts/*.json");
  });

  test("declares the keytar native addon as a package asset", async () => {
    const packageJson = JSON.parse(await readProjectFile("package.json")) as { pkg?: { assets?: string[] } };

    expect(packageJson.pkg?.assets).toContain("node_modules/keytar/build/Release/keytar.node");
  });

  test("lists the Windows CI binary smoke commands", async () => {
    const script = await readProjectFile("scripts/build-binary.mjs");

    expect(script).toContain('"--version"');
    expect(script).toContain('"config validate --config harness.config.json"');
    expect(script).toContain('"demo guardrail-block"');
    expect(script).toContain('"provider credential status TEST_CREDENTIAL"');
    expect(script).toContain('"provider credential set TEST_CREDENTIAL"');
    expect(script).toContain('"provider credential clear TEST_CREDENTIAL"');
  });
});
