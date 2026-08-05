import path from "node:path";
import { fileURLToPath } from "node:url";

import { exec } from "@yao-pkg/pkg";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const output = path.join(projectRoot, "artifacts/nju-agent-harness-win-x64.exe");

export const windowsBinarySmokeCommands = [
  "--version",
  "config validate --config harness.config.json",
  "demo guardrail-block",
  "provider credential status TEST_CREDENTIAL",
  "provider credential set TEST_CREDENTIAL",
  "provider credential clear TEST_CREDENTIAL",
];

// package.json includes node_modules/keytar/build/Release/keytar.node so pkg extracts it outside the executable snapshot.
// CredentialStore reaches this only for credential operations; scripted mock flows stay lazy.
await exec({
  input: path.join(projectRoot, "dist/src/cli/index.js"),
  output,
  targets: ["node22-win-x64"],
  config: path.join(projectRoot, "package.json"),
});
