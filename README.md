# NJU-AgentHarness

AI4SE Coding Agent Harness V0 is a deterministic course project that implements a small coding-agent harness from explicit mechanisms: a self-owned agent loop, mockable LLM boundary, tool dispatch, governance, approval recovery, trace storage, and feedback reinjection.

## Project Summary

The main contribution is the feedback loop. `ScriptedMockLLM` demos and tests prove that tool failures, guardrail outcomes, pass signals, approval states, and no-progress classifications are converted into feedback and reinjected before the next agent decision. CI, demos, and public WebUI mode run offline and do not call real LLM APIs.

## Installation

Use Node.js 22 LTS.

```sh
npm ci
npm run ci:offline
```

Real-provider experiments are optional. Normal tests, demos, CI, and the public mock-only WebUI do not need credentials.

## Running CLI

Validate a config and run deterministic mechanism demos:

```sh
npm run build:server
node dist/src/cli/index.js config validate --config harness.config.example.json
node dist/src/cli/index.js demo guardrail-block
node dist/src/cli/index.js demo feedback-correction
node dist/src/cli/index.js demo no-progress
node dist/src/cli/index.js demo approval-flow
```

Run the shared demo gate used by CI:

```sh
npm run demo:deterministic
```

After installing the package or using the Windows binary, the equivalent direct smoke command is `harness demo guardrail-block`.

## WebUI

Build and start the local WebUI service:

```sh
npm run build
npm run start:web
```

Open `http://127.0.0.1:3000` unless `PORT` is set. The WebUI is a thin operational surface over the same harness demo APIs; it exposes predefined scenarios, trace entries, feedback classifications, stop reasons, and approval controls for the mock approval scenario.

## Configuration

`harness.config.example.json` shows the V0 config shape. Project config stores only `credentialRef` for real-provider experiments, never raw API keys.

## Security Boundaries

V0 is mock-first. Tests, CI, mechanism demos, and public-demo mode use `ScriptedMockLLM` and do not read credentials. Public-demo mode registers no real providers, accepts no arbitrary project paths, commands, mock scripts, uploads, or real provider config, and runs only predefined scenarios in disposable workspaces with restricted commands.

Credentials for optional real-provider experiments are resolved through `CredentialStore`: OS keychain first, environment fallback, and `.env` development fallback with plaintext-risk warnings. Secrets must not be committed, printed, traced, or placed in harness config.

Manage provider credentials through the CLI:

```sh
harness provider credential set <ref>      # hidden input, stores in OS keychain
harness provider credential status <ref>   # reports present/missing, never the secret
harness provider credential clear <ref>    # removes the stored credential
```

Config stores only `credentialRef`, never raw keys. OS keychain is the preferred store; environment variables and `.env` files are fallbacks. `.env` files are plaintext and carry a plaintext-risk warning.

## Testing

```sh
npm test
npm run typecheck
npm run ci:offline
```

`npm run ci:offline` is the shared local and CI gate. It remains offline and mock-only.

## Distribution

Build the primary Windows x64 single-file executable:

```sh
npm run build:binary
```

Expected artifact:

```text
artifacts/nju-agent-harness-win-x64.exe
```

The Windows executable is unsigned. Windows SmartScreen or antivirus tools may warn on first run. Verify the artifact came from the final CI run, prefer the downloaded GitHub Actions artifact over local ad hoc builds, and run smoke commands before evaluation:

```powershell
.\artifacts\nju-agent-harness-win-x64.exe --version
.\artifacts\nju-agent-harness-win-x64.exe config validate --config harness.config.example.json
.\artifacts\nju-agent-harness-win-x64.exe demo guardrail-block
.\artifacts\nju-agent-harness-win-x64.exe provider credential status TEST_CREDENTIAL
```

Expected smoke exits are `0` for `--version` and `config validate`, `4` for the guardrail-block demo denial, and `1` for a missing `TEST_CREDENTIAL` status check.

Docker is an additional Linux x64 runtime and Render deployment path, not the primary artifact.

## Deployment

Temporary public mock-only WebUI URL: FINAL_DELIVERY_REQUIRED

The public demo must expose only predefined mock scenarios and must not accept arbitrary project paths, commands, uploaded repositories, real provider credentials, or real LLM calls.

### Docker WebUI

```sh
docker build -t nju-agent-harness-demo:local .
docker run --rm -e PORT=3000 -p 3000:3000 nju-agent-harness-demo:local
sh scripts/docker-smoke.sh
```

The smoke script checks `/healthz` and invokes the predefined `guardrail-block` demo API.

### Render Public Demo

1. Create a Render Web Service from this repository with the included `render.yaml`.
2. Keep it as a Docker web service with one instance and `MOCK_ONLY=true`.
3. Deploy and verify `/healthz`.
4. Run one predefined mock demo through the WebUI or `/api/run-demo`.
5. Replace the temporary public WebUI URL above with the real Render URL during final delivery.

## CI and Delivery Evidence

**GitHub Actions** runs `npm run ci:offline`, `npm run demo:deterministic`, Docker build, Windows x64 binary build, Windows binary smoke, and artifact upload.

**NJU GitLab CI** runs a `unit-test` job that calls the same `npm run ci:offline` and `npm run demo:deterministic`. NJU GitLab shared runners do not support privileged Docker-in-Docker, so Docker build is covered by GitHub Actions instead.

Final external evidence is tracked in `docs/verification/ci.md` and must be filled with real run URLs, commit hashes, artifact names, final statuses, Docker status, and Render URL before final delivery.

## Third-party Dependencies and Licenses

| Dependency | Purpose | License |
| --- | --- | --- |
| `@fastify/static` | Serve built WebUI assets from the Fastify server. | MIT |
| `commander` | Define stable CLI commands and exit behavior. | MIT |
| `dotenv` | Load optional local `.env` development credential fallback. | BSD-2-Clause |
| `fastify` | Provide the Web API and health endpoint. | MIT |
| `keytar` | Access the OS keychain for provider credentials. | MIT |
| `zod` | Validate config, action, trace, and provider response shapes. | MIT |

## Directory Structure

```text
src/                  Harness core, providers, governance, tools, feedback, CLI, and Web API
src/web/app/          React WebUI
tests/                Offline Vitest coverage for mechanisms, packaging, CI, and docs
examples/mock-scripts/ Deterministic ScriptedMockLLM demo scripts
scripts/              Binary, deterministic demo, and Docker smoke helpers
docs/verification/    Final CI/CD and deployment evidence
artifacts/            Local/CI binary output, not committed
SPEC.md               Approved V0 specification
PLAN.md               Task-by-task implementation plan
AGENT_LOG.md          Process evidence
SPEC_PROCESS.md       Spec and plan process record
REFLECTION.md         Student-authored 1500-2500 Chinese-character reflection skeleton
```

## Known Limits

V0 intentionally excludes MCP, Skills, multi-agent orchestration, parallel scheduling, vector memory, complex RAG, global registries, a full Agent OS, and production-grade real provider management. The OpenAI-compatible provider is experimental and tested only through mock HTTP transport.
