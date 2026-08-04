# Task 13 Report: Fastify Web API

## Baseline

- Branch: `feature/delivery`
- Baseline HEAD before edits: `fafe29f38f8456b5e488e7677dfb7d3f79d73ba9`

## RED Evidence

- Added `tests/web/server.test.ts` and `tests/web/publicMode.test.ts` before production code.
- Ran `npm.cmd test -- tests/web/server.test.ts tests/web/publicMode.test.ts`.
- Expected failure observed: both suites failed because `../../src/web/server.js` did not exist.

## GREEN Evidence

- Implemented `createServer(options)` in `src/web/server.ts` and the listener entrypoint in `src/web/start.ts`.
- Re-ran `npm.cmd test -- tests/web/server.test.ts tests/web/publicMode.test.ts`: 2 files passed, 12 tests passed.
- Ran `npm.cmd run build:server`: passed.

## Implementation Summary

- Added Fastify endpoints for health, scenario discovery, mock demo runs, run lookup, approval, and rejection.
- The API accepts only the four predefined scenario ids and rejects arbitrary scenarios and request fields, including commands, project paths, mock scripts, uploads, and provider configuration.
- Approval routes forward the request `approvalId` to the managed demo session's `approve` or `reject` method.
- Approval-flow sessions remain available by `runId` until resolved; completed sessions are disposed and their final result/trace are retained for lookup.
- `start.ts` serves `dist/web` using `@fastify/static` only when that directory exists.
- The server uses only injected or built-in mock demo-session services. It does not construct credentials, real providers, or network transports.

## Focused Verification

- `npm.cmd test -- tests/web/server.test.ts tests/web/publicMode.test.ts`: passed (12 tests).
- `npm.cmd run build:server`: passed.
- `npm.cmd run ci:offline`: passed (18 files, 187 passed, 1 skipped).
- `git diff --check`: passed.

## Self-Review Notes

- Confirmed all public routes are limited to predefined demo paths; no generic run/configuration endpoint exists.
- Confirmed static serving is confined to `dist/web` and is only enabled when the directory is present.
- Confirmed tests use injected functions and never initialize real providers or issue LLM network calls.

## Files Changed

- `src/web/server.ts`
- `src/web/start.ts`
- `tests/web/server.test.ts`
- `tests/web/publicMode.test.ts`
- `.superpowers/sdd/PLAN/task-13-report.md`

## Commit

- `1d4854fab5cccd012814a9ea3917be5f93748178` (`feat: add web api`)

## Concerns

- None within Task 13 scope.
