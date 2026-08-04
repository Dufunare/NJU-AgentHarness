# NJU-AgentHarness

AI4SE Coding Agent Harness course project.

> Status: specification and planning phase only. No harness implementation code has been written.

## Project Summary

See `SPEC.md` for the approved V0 design once reviewed.

## Scope

V0 is a minimal but complete, deterministic coding agent harness for coursework delivery.

## Installation

Planned in `SPEC.md`; implementation steps will be listed in `PLAN.md`.

## Running

Planned in `SPEC.md`; implementation steps will be listed in `PLAN.md`.

## WebUI

Planned as a thin shell over the same `HarnessCore` API used by CLI. It must run locally and support a temporary public mock-only Render deployment for course evaluation.

## Configuration

Planned around `harness.config.json`.

## Security Boundaries

V0 is mock-first and does not require real LLM credentials for tests, demos, CI, or public mock-only WebUI deployment. Experimental real-provider credentials are stored through `CredentialStore`; config stores only `credentialRef`.

## Testing

Planned as deterministic offline tests with `ScriptedMockLLM`.

## Distribution

Primary distribution is planned as a tested single-file Windows x64 executable. Docker is planned as an additional Linux x64 runtime and Render mock-only WebUI deployment path built from source.

The Windows executable may be unsigned. Final delivery documentation must explain possible first-run warnings and safe verification/run steps.

## Deployment

Temporary public mock-only WebUI URL: final delivery must replace this line with the real deployed URL.

The public demo must expose only predefined mock scenarios and must not accept arbitrary project paths, commands, uploaded repositories, real provider credentials, or real LLM calls.

### Docker WebUI

Build and run the mock-only WebUI service locally:

```sh
docker build -t nju-agent-harness-demo:local .
docker run --rm -e PORT=3000 -p 3000:3000 nju-agent-harness-demo:local
```

The service listens on `$PORT` (default `3000`). Verify the container with the deterministic smoke script:

```sh
sh scripts/docker-smoke.sh
```

The smoke script builds the image, starts the WebUI with `PORT`, checks `/healthz`, and invokes the predefined `guardrail-block` demo scenario.

### Render Public Demo

1. Create a new Render Web Service from this repository and select the included `render.yaml` Blueprint configuration.
2. Keep the service as a Docker web service with one instance and retain `MOCK_ONLY=true`.
3. Deploy and confirm the Render health check at `/healthz` succeeds.
4. Exercise only the predefined demo scenarios in the WebUI or the `/api/run-demo` API.
5. Replace the temporary public WebUI URL line above with the real Render URL during final Task 17 delivery; do not invent or publish a placeholder URL.

## Third-party Dependencies and Licenses

To be completed during implementation. Final README must list each direct dependency, its purpose, and license.

## Directory Structure

```text
docs/reference/        Course reference materials
AGENT_LOG.md          Process log for Superpowers-driven development
SPEC_PROCESS.md       Brainstorming and spec/plan process record
SPEC.md               Design spec
PLAN.md               Implementation plan
docs/verification/ci.md Final CI/CD run and artifact evidence, pending delivery
REFLECTION.md         Student-authored 1500-2500 Chinese-character reflection, skeleton only from agent
```

## Non-goals

V0 excludes MCP, Skills, multi-agent orchestration, parallel scheduling, vector memory, complex RAG, global registries, a full Agent OS, and production-grade real provider management.
