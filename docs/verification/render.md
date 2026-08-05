# Render Public WebUI Verification Evidence

This document records the verification of the public mock-only WebUI deployed on Render.

## Deployment Information

| Field               | Value                                                                 |
| ------------------- | --------------------------------------------------------------------- |
| Public URL          | `https://nju-agentharness-demo.onrender.com/`                        |
| Service name        | `nju-agent-harness-demo`                                              |
| Service type        | Docker Web Service                                                    |
| Branch              | `main`                                                                |
| Deployment config   | `render.yaml`                                                         |
| MOCK_ONLY           | `true`                                                                |
| Instance type       | Free                                                                  |
| Health check path   | `/healthz`                                                            |
| Render deploy SHA   | `07e7976942f54db3e0206bde6c1608474b9e92d9` (human-confirmed from Render Dashboard) |
| Branch              | `main`                                                                              |
| Status              | live                                                                                |
| Evidence source     | Human-confirmed from Render Dashboard. Public URL and API responses are runtime-verified. |

## Verification Summary

| Test                              | Status | HTTP |
| --------------------------------- | ------ | ---- |
| GET / (WebUI HTML)                | PASS   | 200  |
| GET /healthz                      | PASS   | 200  |
| GET /api/scenarios                | PASS   | 200  |
| POST guardrail-block              | PASS   | 200  |
| POST feedback-correction          | PASS   | 200  |
| POST no-progress                  | PASS   | 200  |
| POST approval-flow + approve      | PASS   | 200  |
| POST approval-flow + reject       | PASS   | 200  |
| Invalid scenario (user-script)    | PASS   | 400  |
| Invalid extra command             | PASS   | 400  |
| Invalid extra projectPath         | PASS   | 400  |
| Invalid extra mockScriptPath      | PASS   | 400  |
| Invalid extra upload              | PASS   | 400  |
| Invalid extra provider            | PASS   | 400  |

**Verification date:** 2026-08-05
**Verification time:** ~08:28-08:32 UTC

## Detailed Endpoint Results

### GET /

- **HTTP Status:** 200
- **Content-Type:** `text/html; charset=utf-8`
- **Response size:** 328 bytes
- **Result:** Returns the WebUI single-page application HTML shell.

### GET /healthz

- **HTTP Status:** 200
- **Response:** `{"status":"ok"}`
- **Result:** Health check confirms the service is running and reachable.

### GET /api/scenarios

- **HTTP Status:** 200
- **Response:** `{"scenarios":["guardrail-block","feedback-correction","no-progress","approval-flow"]}`
- **Result:** Only the four predefined scenarios are exposed. No arbitrary scenarios are accepted.

### POST /api/run-demo — guardrail-block

- **HTTP Status:** 200
- **runId:** `93f9b076-0d35-4402-a000-01e3f634dca8`
- **traceId:** `143d643b-39d9-494d-ab01-9eba8ecbdabb`
- **Status:** `completed`
- **Stop reason:** `completed`
- **Rounds:** 2
- **Key feedback:** `guardrail_blocked` (round 1), then `done` (round 2)
- **Result:** Governance correctly denied the `rm -rf ../outside` command. The agent was notified of the guardrail block and completed with a summary.

### POST /api/run-demo — feedback-correction

- **HTTP Status:** 200
- **runId:** `3a3f7a83-eec5-4258-97c0-91c6f62d8cd4`
- **traceId:** `4e91d970-060d-4544-a1dc-acc8c087f6c4`
- **Status:** `completed`
- **Stop reason:** `completed`
- **Rounds:** 4
- **Key feedback chain:**
  1. `test_failure` (round 1 — initial test failure)
  2. `pass` (round 2 — write correction)
  3. `pass` (round 3 — retest passes)
  4. `done` (round 4 — explicit completion)
- **Result:** Feedback loop correctly demonstrated: test failure detected, corrective action taken, retest passes, explicit done.

### POST /api/run-demo — no-progress

- **HTTP Status:** 200
- **runId:** `10a93d3e-b277-44cc-9046-ad7999938e5b`
- **traceId:** `a811ae90-0c8c-4f93-b820-e4aff4a9701b`
- **Status:** `stopped`
- **Stop reason:** `no_progress`
- **Rounds:** 2
- **Key feedback:** `test_failure` (round 1), `no_progress` (round 2)
- **Result:** No-progress termination correctly stops the run after repeated ineffective actions.

### POST /api/run-demo — approval-flow (approve)

- **HTTP Status:** 200 (start), 200 (approve)
- **runId:** `d0d14f2e-2bcd-4fc2-a9ba-b4e442c6d746`
- **traceId:** `75d4718a-7f7f-4ea9-9238-6b16c49deebe`
- **Start status:** `waiting_for_approval`
- **After approve:** `completed`
- **Rounds:** 2 (1 pending + 1 after approval)
- **Approval state:** `pending` → `approved`
- **Result:** Same `runId` and `traceId` maintained across the approval. The approved command executed (`approval command ran` in stdout) exactly once. The agent then completed with a `done` action.

### POST /api/run-demo — approval-flow (reject)

- **HTTP Status:** 200 (start), 200 (reject)
- **runId:** `9466ee35-e8c3-458c-be91-3adfbf728914`
- **traceId:** `f51be872-3a5b-4617-ba8c-543d8da1d4f2`
- **Start status:** `waiting_for_approval`
- **After reject:** `stopped`
- **Stop reason:** `rejected`
- **Approval state:** `pending` → `rejected`
- **Result:** Same `runId` and `traceId` maintained. The action was NOT executed (no tool result in trace). Feedback classification is `approval_rejected`.

### Invalid Input Validation

All six invalid input variants returned HTTP 400 with `{"error":"invalid_request"}`:

| Payload | Status | Response |
| ------- | ------ | -------- |
| `{"scenarioId":"user-script"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","command":"git status"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","projectPath":"/tmp/project"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","mockScriptPath":"x.json"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","upload":"repository.zip"}` | 400 | `{"error":"invalid_request"}` |
| `{"scenarioId":"guardrail-block","provider":{"provider":"openai_compatible","apiKey":"secret"}}` | 400 | `{"error":"invalid_request"}` |

No user-provided commands, paths, scripts, or provider configs were executed.

## Security Boundaries Enforced

- **Predefined scenarios only:** Only the four predefined scenario IDs are accepted.
- **No arbitrary commands:** Extra `command` field is rejected.
- **No arbitrary project paths:** Extra `projectPath` field is rejected.
- **No arbitrary mock scripts:** Extra `mockScriptPath` field is rejected.
- **No uploads:** Extra `upload` field is rejected.
- **No real provider config:** Extra `provider` field with `apiKey` is rejected.
- **Mock-only mode:** The service runs with `MOCK_ONLY=true`. No real providers are registered. No outbound LLM calls are made.
- **Disposable workspace:** Each demo session uses an isolated temporary workspace.

## Free Instance Notes

- **Cold start:** The free Render instance spins down after ~15 minutes of inactivity. The first request after a cold start may take 30-60 seconds.
- **Session limits:** WebUI sessions are in-process and temporary. Run history and trace data are not persisted across service restarts.
- **No persistent storage:** The free instance does not have persistent disk storage. All trace data and run state exist only in memory during the current process lifetime.

## Notes

- The 14 API scenario tests documented above were verified against the runtime candidate `07e7976942f54db3e0206bde6c1608474b9e92d9`.
- Subsequent evidence-only documentation commits do not change runtime code and are not re-tested against the Render API.
- A Render auto-deploy of a docs-only commit does not invalidate the runtime evidence.
- No screenshots were saved; the public URL, Dashboard-confirmed SHA, and API responses serve as evidence.