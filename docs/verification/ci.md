# CI/CD and Distribution Verification Evidence

## Evidence Provenance

- **GitHub Actions:** Verified via the GitHub API (`gh run view` / API) against the live repository.
- **NJU GitLab pipeline:** Pipeline URL and PASS status were human-confirmed by the student in the authenticated NJU GitLab UI. The candidate commit SHA was verified by cross-referencing `origin/main` and `nju/main` git refs.
- **Render deploy SHA:** Human-confirmed by the student from the Render Dashboard.
- **GitHub Release:** Verified via the GitHub API (`gh release view` / API). The release asset was downloaded and the SHA-256 was computed locally.
- No screenshots were used; no fields were invented.

## Runtime-Verified Delivery Candidate

| Evidence                       | Value                                                                   |
| ------------------------------ | ----------------------------------------------------------------------- |
| Candidate commit               | `07e7976942f54db3e0206bde6c1608474b9e92d9`                              |
| GitHub repository              | https://github.com/Dufunare/NJU-AgentHarness                             |
| NJU GitLab repository          | https://git.nju.edu.cn/Funare/nju-agentharness                           |
| GitHub Actions run             | https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454   |
| GitHub Actions status          | PASS                                                                    |
| NJU GitLab pipeline            | https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991       |
| NJU GitLab pipeline status     | PASS                                                                    |
| GitHub and GitLab commit match | YES — both `origin/main` and `nju/main` point to `07e7976...`            |
| GitHub Release                 | https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0           |
| Render public WebUI            | https://nju-agentharness-demo.onrender.com/                             |
| Render deploy SHA              | `07e7976942f54db3e0206bde6c1608474b9e92d9`                              |
| Render status                  | live                                                                    |

## GitHub Actions Job Evidence

**Run:** https://github.com/Dufunare/NJU-AgentHarness/actions/runs/30994601454
**Workflow:** CI
**Branch:** `main`
**Commit:** `07e7976942f54db3e0206bde6c1608474b9e92d9`
**Event:** push
**Conclusion:** success

| Job                     | Result | Steps                                                                                        |
| ----------------------- | ------ | -------------------------------------------------------------------------------------------- |
| Offline tests and demos | PASS   | `npm ci`, `npm run ci:offline` (typecheck + test), `npm run demo:deterministic`              |
| Docker build            | PASS   | `npm ci`, `npm run ci:offline`, `docker build -t nju-agent-harness-demo:ci .`                |
| Windows binary artifact | PASS   | `npm ci`, `npm run ci:offline`, `npm run build:binary`, smoke, `actions/upload-artifact`     |

The Windows binary smoke in CI confirmed:
- `--version` → exit 0 (`0.1.0`)
- `config validate` → exit 0
- `demo guardrail-block` → exit 4 (expected denial)
- `provider credential status TEST_CREDENTIAL` → exit 1 (expected missing)

## NJU GitLab Pipeline Evidence

**Pipeline:** https://git.nju.edu.cn/Funare/nju-agentharness/-/pipelines/317991
**Branch:** `main`
**Commit:** `07e7976942f54db3e0206bde6c1608474b9e92d9`
**Pipeline status:** PASS
**unit-test job:** PASS

Pipeline URL and PASS status were human-confirmed by the student in the authenticated NJU GitLab UI.

The `unit-test` job executes:
- `npm ci`
- `npm run ci:offline`
- `npm run demo:deterministic`

Docker build is covered by GitHub Actions. The NJU GitLab shared runner does not support privileged Docker-in-Docker, so the `.gitlab-ci.yml` `unit-test` job runs only the course-required offline test gate and deterministic demos.

## Release and Windows Artifact Evidence

**Release:** https://github.com/Dufunare/NJU-AgentHarness/releases/tag/1.0
**Tag:** `1.0`
**Target:** `main`
**Draft:** no
**Prerelease:** no

| Evidence                     | Value                                                                  |
| ---------------------------- | ---------------------------------------------------------------------- |
| Release asset name           | `nju-agent-harness-win-x64.exe`                                        |
| Release asset size           | 76,950,832 bytes                                                       |
| Release asset SHA-256        | `b23ea58335739b5909926bc32fc55c90445fba85d026bdf1b94c1aad54f4936b`     |
| Target platform              | Windows x64                                                            |
| Signed                       | No (unsigned)                                                          |
| Smoke evidence               | GitHub Actions Windows job (see above)                                 |

The Release asset is the primary distribution artifact for evaluators. The Actions artifact (`nju-agent-harness-win-x64` from the same run) is a secondary CI evidence path.

## Final Evidence Status

### Completed

- GitHub Actions offline tests and deterministic demos
- GitHub Actions Docker build
- GitHub Actions Windows binary build, smoke, and artifact upload
- NJU GitLab `unit-test` PASS
- GitHub and GitLab testing the same commit (`07e7976...`)
- GitHub Release `1.0` with verified Windows x64 asset
- Render public WebUI deployed at `https://nju-agentharness-demo.onrender.com/`
- All 14 Render API, scenario, approval, and invalid-input tests verified (see `docs/verification/render.md`)
- All course requirements except reflection are met (see `docs/verification/final-checklist.md`)

### Pending

- Student-authored `REFLECTION.md` body (1500–2500 Chinese characters)
- After reflection commit: confirm latest GitHub Actions and NJU GitLab `unit-test` both PASS
- Course submission platform upload

**Note:** This evidence-only documentation commit is later than the runtime-verified candidate `07e7976...`. The 14 Render API scenario tests were verified against `07e7976...` and are not re-executed for this documentation-only change. A subsequent Render auto-deploy of a docs-only commit does not invalidate the runtime evidence.