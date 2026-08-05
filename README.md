# NJU-AgentHarness

AI4SE Coding Agent Harness V0 is a deterministic course project that implements a small coding-agent harness from explicit mechanisms: a self-owned agent loop, mockable LLM boundary, tool dispatch, governance, approval recovery, trace storage, and feedback reinjection.

## Evaluator Quick Start

**Public WebUI:** [https://nju-agentharness-demo.onrender.com/](https://nju-agentharness-demo.onrender.com/)

> The Render free instance spins down after ~15 minutes of inactivity. The first request after a cold start may take 30–60 seconds.

### 5-Minute Audit Path

1. **WebUI — feedback-correction:** Open the public URL, select `feedback-correction`, click Run. Observe the 4-round trace: test failure → corrective write → retest pass → explicit done. The feedback loop is the main contribution.

2. **WebUI — guardrail-block:** Select `guardrail-block`, click Run. Observe the governance denial: `rm -rf ../outside` is blocked before tool execution. The agent completes with a summary.

3. **WebUI — approval-flow:** Select `approval-flow`, click Run. The run pauses with `waiting_for_approval`. Click **Approve** — the approved command executes, the run completes. Start a new `approval-flow`, then click **Reject** — the action is not executed, the run stops with `rejected`.

4. **Local — deterministic demos:**
   ```sh
   npm ci
   npm run demo:deterministic
   ```

5. **Check CI and evidence:**
   - GitHub Actions: [CI workflow](https://github.com/Dufunare/NJU-AgentHarness/actions)
   - Delivery evidence: `docs/verification/ci.md`, `docs/verification/render.md`, `docs/verification/final-checklist.md`

### Evaluator / Submission Links

| Resource | URL |
| -------- | --- |
| GitHub source repository | https://github.com/Dufunare/NJU-AgentHarness |
| NJU GitLab submission repository | https://git.nju.edu.cn/Funare/nju-agentharness |
| GitHub Release 1.0 | https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0 |
| Public WebUI | https://nju-agentharness-demo.onrender.com/ |
| GitHub Actions candidate run | https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454 |
| NJU GitLab candidate pipeline | https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991 |

**Runtime-verified candidate:** `07e7976942f54db3e0206bde6c1608474b9e92d9`

**GitHub Actions:** PASS &nbsp;|&nbsp; **NJU GitLab pipeline:** PASS &nbsp;|&nbsp; **Render deployment:** live

## Project Summary

The main contribution is the feedback loop. `ScriptedMockLLM` demos and tests prove that tool failures, guardrail outcomes, pass signals, approval states, and no-progress classifications are converted into feedback and reinjected before the next agent decision. CI, demos, and public WebUI mode run offline and do not call real LLM APIs.

## Installation

Use Node.js 22 LTS.

```sh
npm ci
npm run ci:offline
```

Real-provider experiments are optional. Normal tests, demos, CI, and the public mock-only WebUI do not need credentials.

## CLI Command Reference

Build the server first:

```sh
npm run build:server
```

### From source

```sh
node dist/src/cli/index.js <command> [options]
```

### Via Windows binary

```powershell
.\artifacts\nju-agent-harness-win-x64.exe <command> [options]
```

### Commands

| Command | Description |
| ------- | ----------- |
| `harness run "<goal>" --config <path>` | Start a harness run with the given goal and config. |
| `harness demo <scenario>` | Run a deterministic mechanism demo. Scenarios: `guardrail-block`, `feedback-correction`, `no-progress`, `approval-flow`. |
| `harness trace <runId> [--config <path>]` | Read persisted trace entries for a run. |
| `harness config validate --config <path>` | Validate a harness config file. |
| `harness provider check --config <path>` | Check mock readiness (scripted_mock) or credential availability (openai_compatible). Does not make network requests to remote providers. |
| `harness provider credential set <ref>` | Store a credential in the OS keychain. Uses hidden input. |
| `harness provider credential status <ref>` | Report whether a credential is present or missing. Never echoes the secret. |
| `harness provider credential clear <ref>` | Remove a stored credential. |
| `harness approve <runId> <approvalId> [--config <path>]` | Approve a pending action and resume the run. |
| `harness reject <runId> <approvalId> [--config <path>]` | Reject a pending action and stop the run. |

### Exit Codes

| Code | Meaning |
| ---- | ------- |
| 0 | Command succeeded. |
| 1 | Validation, test, feedback, or run failure. |
| 2 | Usage/configuration error. |
| 3 | Approval is required (run is waiting). |
| 4 | Dangerous action denied. |

### Example

```sh
npm run build:server
node dist/src/cli/index.js config validate --config harness.config.example.json
node dist/src/cli/index.js demo guardrail-block
node dist/src/cli/index.js run "Inspect the project README" --config harness.config.example.json
```

## Demo Scenarios

| Scenario | Mechanism | Expected Outcome |
| -------- | --------- | ---------------- |
| `guardrail-block` | Governance | `rm -rf ../outside` is denied before execution. Agent completes with `guardrail_blocked` feedback. |
| `feedback-correction` | Feedback loop | Initial test failure → corrective write → retest passes → explicit done. |
| `no-progress` | No-progress detection | Repeated ineffective action triggers `no_progress` stop after threshold. |
| `approval-flow` | HITL approval | Run pauses with `waiting_for_approval`. Use `approve` or `reject` to continue. |

> The CLI `demo approval-flow` automatically approves the pending action. To test rejection, use the WebUI reject button or the `reject` CLI command.

## Configuration

`harness.config.example.json` is a runnable example config. It uses `examples/mock-scripts/basic-run.json` — a two-round scripted mock that reads the README and completes.

### Config Fields

| Field | Type | Description |
| ----- | ---- | ----------- |
| `workspaceRoot` | string | Workspace root directory (relative to config file). |
| `enabledTools` | string[] | Enabled tool names: `read_file`, `write_file`, `run_command`, `run_tests`. |
| `testCommand` | string | Command executed by `run_tests` tool. |
| `commandTimeoutMs` | number | Timeout for tool commands in milliseconds. |
| `maxRounds` | number | Maximum agent decision rounds. |
| `wallClockBudgetMs` | number | Maximum wall-clock time for a run. |
| `feedbackRetryPolicy.noProgressThreshold` | number | Repeated identical action/result threshold for no-progress stop. |
| `outputLimits.stdoutChars` | number | Max stdout characters stored in trace. |
| `outputLimits.stderrChars` | number | Max stderr characters stored in trace. |
| `outputLimits.fileContentChars` | number | Max file content characters stored in trace. |
| `approvalPolicy.requireApprovalCommands` | string[] | Command prefixes that require human approval. |
| `llm.provider` | `"scripted_mock"` \| `"openai_compatible"` | LLM provider type. |
| `llm.mockScriptPath` | string | Path to mock script JSON (relative to config file). Required for `scripted_mock`. |
| `llm.baseUrl` | string | Base URL for the OpenAI-compatible API. Only for `openai_compatible`. |
| `llm.model` | string | Model name sent to the provider. Only for `openai_compatible`. |
| `llm.credentialRef` | string | Credential reference name for key lookup. Only for `openai_compatible`. |
| `llm.timeoutMs` | number | Request timeout in milliseconds. Only for `openai_compatible`. |
| `memory.path` | string | Memory storage path (optional, defaults to `.harness/memory.json`). |
| `trace.path` | string | Trace storage path (optional, defaults to `.harness/traces`). |

### Scripted Mock Config

```json
"llm": { "provider": "scripted_mock", "mockScriptPath": "examples/mock-scripts/basic-run.json" }
```

### OpenAI-Compatible Config

```json
"llm": {
  "provider": "openai_compatible",
  "baseUrl": "https://api.openai.com/v1",
  "model": "gpt-4o",
  "credentialRef": "openai",
  "timeoutMs": 30000
}
```

The `credentialRef` field is the exact string used as the credential name with `provider credential set <ref>`, and as the exact environment variable or `.env` key. For example, `credentialRef: "OPENAI_API_KEY"` corresponds to:

```sh
harness provider credential set OPENAI_API_KEY
```

or `.env`:

```sh
OPENAI_API_KEY=sk-...
```

The `.env` file is plaintext — use OS keychain for production.

## WebUI

### Public URL

**https://nju-agentharness-demo.onrender.com/**

### Local Start

```sh
npm run build
npm run start:web
```

Open `http://127.0.0.1:3000` unless `PORT` is set.

### Interface

The WebUI is a thin operational surface over the same harness demo APIs. It displays:

- Scenario selector (four predefined scenarios)
- Run button
- Current run status and stop reason
- Per-round trace: decision, action, governance result, tool result, feedback classification
- Approve/Reject controls for pending approval runs

### API Endpoints

| Method | Path | Description |
| ------ | ---- | ----------- |
| GET | `/` | WebUI HTML shell |
| GET | `/healthz` | Health check → `{"status":"ok"}` |
| GET | `/api/scenarios` | List predefined scenario IDs |
| POST | `/api/run-demo` | Run a demo scenario `{"scenarioId":"<id>"}` |
| GET | `/api/run/:id` | Read trace for a run |
| POST | `/api/run/:id/approve` | Approve pending action `{"approvalId":"<id>"}` |
| POST | `/api/run/:id/reject` | Reject pending action `{"approvalId":"<id>"}` |

### Security Boundaries

- **Mock-only:** Public demo mode registers no real providers and makes no outbound LLM calls.
- **Predefined scenarios only:** Only the four predefined scenario IDs are accepted. Arbitrary scenario IDs, user commands, project paths, mock scripts, uploads, and real provider configs are rejected with HTTP 400.
- **Disposable workspace:** Each demo session uses an isolated temporary workspace.
- **No accounts, no persistence:** Sessions are in-process and temporary. Run history and trace data are not persisted across service restarts.

### Free Instance Notes

- **Cold start:** The Render free instance spins down after ~15 minutes of inactivity. The first request may take 30–60 seconds.
- **No persistent storage:** Trace data and run state exist only in memory during the current process lifetime.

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

### Primary: Windows x64 Binary

The primary distribution artifact is a single-file Windows x64 executable.

**Download from GitHub Release 1.0:** [https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0](https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0)

Release asset: `nju-agent-harness-win-x64.exe` (76,950,832 bytes, SHA-256 `B23EA583...`)

**Download from GitHub Actions (secondary):** Go to the [CI workflow](https://github.com/Dufunare/NJU-AgentHarness/actions), open the latest passing run, scroll to Artifacts, and download `nju-agent-harness-win-x64`.

**Build from source:**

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

### Additional: Docker (Linux x64, Render)

Docker is an additional Linux x64 runtime and Render deployment path, not the primary distribution artifact. The Docker image is not pushed to a public registry.

```sh
docker build -t nju-agent-harness-demo:local .
docker run --rm -e PORT=3000 -p 3000:3000 nju-agent-harness-demo:local
sh scripts/docker-smoke.sh
```

## Deployment

**Public mock-only WebUI:** [https://nju-agentharness-demo.onrender.com/](https://nju-agentharness-demo.onrender.com/)

The public demo exposes only predefined mock scenarios and does not accept arbitrary project paths, commands, uploaded repositories, real provider credentials, or real LLM calls.

### Render Deployment

1. Create a Render Web Service from this repository with the included `render.yaml`.
2. Keep it as a Docker web service with one instance and `MOCK_ONLY=true`.
3. Deploy and verify `/healthz`.
4. Run one predefined mock demo through the WebUI or `/api/run-demo`.

See `docs/verification/render.md` for the full verification record.

## CI and Delivery Evidence

**GitHub Actions** runs `npm run ci:offline`, `npm run demo:deterministic`, Docker build, Windows x64 binary build, Windows binary smoke, and artifact upload.

**NJU GitLab CI** runs a `unit-test` job that calls the same `npm run ci:offline` and `npm run demo:deterministic`. NJU GitLab shared runners do not support privileged Docker-in-Docker, so Docker build is covered by GitHub Actions instead.

Final external evidence is tracked in:
- `docs/verification/ci.md` — CI/CD pipeline and artifact evidence
- `docs/verification/render.md` — Render public WebUI verification
- `docs/verification/final-checklist.md` — Course requirement compliance matrix

## Third-party Dependencies and Licenses

### Runtime

| Dependency | Purpose | License |
| --- | --- | --- |
| `@fastify/static` | Serve built WebUI assets from the Fastify server. | MIT |
| `commander` | Define stable CLI commands and exit behavior. | MIT |
| `dotenv` | Load optional local `.env` development credential fallback. | BSD-2-Clause |
| `fastify` | Provide the Web API and health endpoint. | MIT |
| `keytar` | Access the OS keychain for provider credentials. | MIT |
| `zod` | Validate config, action, trace, and provider response shapes. | MIT |

### Web Build

| Dependency | Purpose | License |
| --- | --- | --- |
| `react` | WebUI component library. | MIT |
| `react-dom` | WebUI DOM rendering. | MIT |
| `vite` | WebUI build tool. | MIT |
| `@vitejs/plugin-react` | Vite React integration. | MIT |

### Test

| Dependency | Purpose | License |
| --- | --- | --- |
| `vitest` | Test runner and assertion library. | MIT |
| `@testing-library/react` | React component testing utilities. | MIT |
| `@testing-library/jest-dom` | DOM-specific matchers for tests. | MIT |
| `jsdom` | Browser-like DOM environment for WebUI tests. | MIT |

### Packaging

| Dependency | Purpose | License |
| --- | --- | --- |
| `@yao-pkg/pkg` | Package Node.js project into a single-file executable. | MIT |
| `typescript` | TypeScript compiler and type checker. | Apache-2.0 |
| `@types/node` | TypeScript type definitions for Node.js. | MIT |
| `@types/react` | TypeScript type definitions for React. | MIT |
| `@types/react-dom` | TypeScript type definitions for React DOM. | MIT |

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