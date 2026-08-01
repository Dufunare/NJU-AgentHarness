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
