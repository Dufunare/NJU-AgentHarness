# CI/CD Verification Evidence

This document records reproducible delivery evidence for the project.

Evidence under **Verified GitHub Delivery Evidence** has already been collected from real CI runs and a downloaded Windows artifact. Fields marked `FINAL_DELIVERY_REQUIRED` remain pending and must not be replaced with invented URLs, hashes, or statuses.

## Verified GitHub Delivery Evidence

| Evidence                      | Value                                                                 |
| ----------------------------- | --------------------------------------------------------------------- |
| Verification date             | 2026-08-05                                                            |
| GitHub Actions workflow       | CI                                                                    |
| GitHub Actions run URL        | https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30969279813 |
| GitHub Actions run number     | 10                                                                    |
| Tested branch                 | `feature/delivery`                                                    |
| Tested commit                 | `135a85851932f347cf97fdc2abf5ea1cf203dc1f`                            |
| Overall GitHub Actions status | PASS                                                                  |
| Offline tests and demos       | PASS                                                                  |
| Docker build                  | PASS                                                                  |
| Windows binary build          | PASS                                                                  |
| Windows binary smoke in CI    | PASS                                                                  |
| Windows artifact upload       | PASS                                                                  |

### GitHub Actions Job Results

| Job                     | Result | Verified steps                                                                        |
| ----------------------- | ------ | ------------------------------------------------------------------------------------- |
| Offline tests and demos | PASS   | `npm ci`, `npm run ci:offline`, `npm run demo:deterministic`                          |
| Docker build            | PASS   | `npm ci`, `npm run ci:offline`, `docker build -t nju-agent-harness-demo:ci .`         |
| Windows binary artifact | PASS   | `npm ci`, `npm run ci:offline`, `npm run build:binary`, binary smoke, artifact upload |

The Windows CI test run completed with:

* 23 test files passed
* 213 tests passed
* 1 test skipped
* 0 test failures

## Windows Artifact Evidence

| Evidence                         | Value                                                                     |
| -------------------------------- | ------------------------------------------------------------------------- |
| GitHub Actions artifact name     | `nju-agent-harness-win-x64`                                               |
| Artifact ID                      | `8915914992`                                                              |
| Artifact source commit           | `135a85851932f347cf97fdc2abf5ea1cf203dc1f`                                |
| Artifact archive size            | 27,082,789 bytes                                                          |
| Artifact archive digest          | `sha256:c4483159e228827a6f21c71e71bdc87242f4a57619423aa54c87cfaae8f80886` |
| Extracted executable name        | `nju-agent-harness-win-x64.exe`                                           |
| Extracted executable size        | 76,950,832 bytes                                                          |
| Extracted executable SHA-256     | `B23EA58335739B5909926BC32FC55C90445FBA85D026BDF1B94C1AAD54F4936B`        |
| Downloaded artifact smoke status | PASS                                                                      |
| Smoke verification date          | 2026-08-05                                                                |

The GitHub artifact digest identifies the downloaded ZIP archive. The executable SHA-256 identifies the extracted `.exe`; the two hashes are expected to differ because they refer to different files.

### Downloaded Windows Binary Smoke Results

| Command                                                                              | Expected exit code | Actual exit code | Result |
| ------------------------------------------------------------------------------------ | -----------------: | ---------------: | ------ |
| `nju-agent-harness-win-x64.exe --version`                                            |                  0 |                0 | PASS   |
| `nju-agent-harness-win-x64.exe config validate --config harness.config.example.json` |                  0 |                0 | PASS   |
| `nju-agent-harness-win-x64.exe demo guardrail-block`                                 |                  4 |                4 | PASS   |
| `nju-agent-harness-win-x64.exe provider credential status TEST_CREDENTIAL`           |                  1 |                1 | PASS   |

Additional observed output:

* Version: `0.1.0`
* Configuration validation: `Configuration is valid.`
* Guardrail classification: `guardrail_blocked`
* Guardrail reason: `Workspace-external recursive deletion is denied.`
* Missing credential result: `Credential is missing.`

## NJU GitLab Pipeline Evidence

The NJU GitLab shared runner does not support privileged Docker-in-Docker. The `.gitlab-ci.yml` `unit-test` job runs only the course-required offline test gate and deterministic demos. Docker build is covered by GitHub Actions (see above).

| Evidence                                | Value                   | Notes                                                                               |
| --------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------- |
| NJU GitLab project                      | `Funare/nju-agentharness` |                                                                                    |
| `.gitlab-ci.yml` tested commit          | `b7102c9`               | Pushed to `nju/feature/delivery`; same commit as GitHub `origin/feature/delivery`. |
| NJU GitLab pipeline URL                 | FINAL_DELIVERY_REQUIRED | Requires human to capture from NJU GitLab web UI.                                   |
| `unit-test` job status                  | FINAL_DELIVERY_REQUIRED | Must be PASS.                                                                       |
| `unit-test` commands                    | `npm ci`, `npm run ci:offline`, `npm run demo:deterministic` |                                                                                     |
| GitLab DinD                            | NOT USED                | Shared runner lacks privileged capability; Docker build is on GitHub Actions.       |
| GitHub and GitLab commit match          | `b7102c9` matches       | Both `origin/feature/delivery` and `nju/feature/delivery` point to `b7102c9`.       |

## Final Cross-Platform Delivery Evidence

The entries below are not yet complete.

| Evidence                                        | Value                   | Final delivery requirement                                                                         |
| ----------------------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------- |
| Final delivery commit hash                      | FINAL_DELIVERY_REQUIRED | Record the exact commit pushed to both GitHub and NJU GitLab for final verification.               |
| Final GitHub Actions run URL                    | FINAL_DELIVERY_REQUIRED | Record the passing GitHub workflow for the final delivery commit.                                  |
| Final GitHub Actions status                     | FINAL_DELIVERY_REQUIRED | Must be PASS.                                                                                      |
| NJU GitLab pipeline URL or screenshot reference | FINAL_DELIVERY_REQUIRED | Record the passing NJU GitLab pipeline URL, or a checked-in screenshot if the pipeline is private. |
| NJU GitLab pipeline status                      | FINAL_DELIVERY_REQUIRED | Must be PASS.                                                                                      |
| GitHub and GitLab commit match                  | FINAL_DELIVERY_REQUIRED | Confirm both systems tested the same commit hash.                                                  |
| Render public WebUI URL                         | https://nju-agentharness-demo.onrender.com/ | Verified 2026-08-05.                                                                                |
| Render `/healthz` result                        | PASS — HTTP 200, `{"status":"ok"}`           | Verified 2026-08-05.                                                                                |
| Render predefined demo result                   | PASS — all 4 scenarios verified              | See `docs/verification/render.md` for full trace.                                                   |
| Render deployment commit                        | FINAL_DELIVERY_REQUIRED                      | Requires human to read from Render Dashboard.                                                       |
| Final reflection status                         | FINAL_DELIVERY_REQUIRED                      | Confirm `REFLECTION.md` contains a student-authored 1500–2500 Chinese-character body.              |

## Final Delivery Gate

1. Complete the student-authored 1500–2500 Chinese-character body in `REFLECTION.md`.
2. Push the same candidate commit to GitHub and NJU GitLab.
3. Confirm the GitHub Actions workflow and the NJU GitLab `unit-test` pipeline both pass for that exact commit.
4. Deploy the Docker Web Service to Render with `MOCK_ONLY=true`.
5. Verify that the Render `/healthz` endpoint returns HTTP 200.
6. Run a predefined public mock demo through the WebUI or `/api/run-demo`.
7. Replace the README public mock-only WebUI placeholder with the real Render URL.
8. Fill every remaining `FINAL_DELIVERY_REQUIRED` field above with real evidence.
9. Commit the completed evidence documentation.
10. Push the evidence commit to both GitHub and NJU GitLab and verify that both final pipelines pass again.
11. Confirm the repository worktree is clean and that no placeholder remains in the final delivery documents.

## Current Delivery Status

Completed:

* GitHub offline tests and deterministic demos
* GitHub Docker build
* Windows test execution
* Windows binary build
* Windows binary smoke inside GitHub Actions
* Windows artifact upload
* Downloaded Windows artifact smoke on an independent Windows environment
* NJU GitLab `unit-test` job definition (offline tests + deterministic demos)
* GitLab DinD removal (shared runner constraint)
* `feature/delivery` commit `b7102c9` pushed to both GitHub and NJU GitLab
* Render public WebUI deployed at `https://nju-agentharness-demo.onrender.com/`
* Render `/healthz` verified (HTTP 200)
* Render all 4 scenarios verified (guardrail-block, feedback-correction, no-progress, approval-flow)
* Render approval approve/reject flow verified
* Render invalid-input rejection verified (6 variants, all HTTP 400)
* README evaluator guide with public URL, CLI reference, demo table, config reference, API endpoints
* Course requirement compliance matrix (`docs/verification/final-checklist.md`)
* Render verification evidence (`docs/verification/render.md`)

Pending:

* NJU GitLab pipeline URL (requires human to capture from web UI)
* NJU GitLab `unit-test` PASS verification
* Render deploy SHA (requires human to read from Render Dashboard)
* Student-authored final reflection
* Final evidence documentation commit
* Final matching GitHub and NJU GitLab pipelines
* Windows artifact upload
* Downloaded Windows artifact smoke on an independent Windows environment
* NJU GitLab `unit-test` job definition (offline tests + deterministic demos)
* GitLab DinD removal (shared runner constraint)
* `feature/delivery` commit `b7102c9` pushed to both GitHub and NJU GitLab

Pending:

* NJU GitLab pipeline URL (requires human to capture from web UI)
* NJU GitLab `unit-test` PASS verification
* Render public mock-only deployment
* Render `/healthz` verification
* Render predefined public demo verification
* Student-authored final reflection
* Final evidence documentation commit
* Final matching GitHub and NJU GitLab pipelines
