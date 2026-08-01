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

## Web UI

Planned as a local thin shell over the same `HarnessCore` API used by CLI.

## Configuration

Planned around `harness.config.json`.

## Security Boundaries

V0 is mock-first and does not require real LLM credentials for tests or demos. See `SPEC.md`.

## Testing

Planned as deterministic offline tests with `ScriptedMockLLM`.

## Distribution

Planned binary build and Docker startup paths are described in `SPEC.md`.

## Directory Structure

```text
docs/reference/        Course reference materials
AGENT_LOG.md          Process log for Superpowers-driven development
SPEC_PROCESS.md       Brainstorming and spec/plan process record
SPEC.md               Design spec, to be created after design approval
PLAN.md               Implementation plan, to be created after SPEC approval
```

## Non-goals

V0 excludes MCP, Skills, multi-agent orchestration, parallel scheduling, vector memory, complex RAG, global registries, a full Agent OS, and production-grade real provider management.
