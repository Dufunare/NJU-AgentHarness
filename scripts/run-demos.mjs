import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cli = path.join(projectRoot, "dist/src/cli/index.js");

const demos = [
  { args: ["demo", "guardrail-block"], expectedExitCode: 4 },
  { args: ["demo", "feedback-correction"], expectedExitCode: 0 },
  { args: ["demo", "no-progress"], expectedExitCode: 1 },
  { args: ["demo", "approval-flow"], expectedExitCode: 0 },
];

for (const demo of demos) {
  const result = spawnSync(process.execPath, [cli, ...demo.args], { cwd: projectRoot, encoding: "utf8" });
  if (result.status !== demo.expectedExitCode) {
    process.stderr.write(`Demo ${demo.args.join(" ")} exited ${result.status}; expected ${demo.expectedExitCode}.\n`);
    process.stderr.write(result.stdout);
    process.stderr.write(result.stderr);
    process.exit(1);
  }
}

process.stdout.write("Deterministic mechanism demos passed.\n");
