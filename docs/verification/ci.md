# CI/CD Verification Evidence

This file is the final delivery evidence checklist. Fields marked `FINAL_DELIVERY_REQUIRED` must be replaced with real evidence after the final GitHub and NJU GitLab pipelines, Windows artifact smoke test, Docker build, and Render deployment run. Do not replace pending fields with invented URLs.

| Evidence | Value | Final delivery requirement |
| --- | --- | --- |
| GitHub Actions run URL | FINAL_DELIVERY_REQUIRED | Record the real final passing workflow run URL. |
| NJU GitLab pipeline URL or screenshot reference | FINAL_DELIVERY_REQUIRED | Record the real NJU GitLab final passing pipeline URL or a checked-in screenshot reference if the platform is private. |
| Commit hash | FINAL_DELIVERY_REQUIRED | Record the exact commit tested by both final CI systems. |
| Final status | FINAL_DELIVERY_REQUIRED | Record pass/fail status for GitHub Actions and NJU GitLab. |
| Windows binary artifact name | nju-agent-harness-win-x64.exe | Confirm the downloaded final artifact name and smoke result. |
| Docker build status | FINAL_DELIVERY_REQUIRED | Record the final Docker build result and image/reference used for Render. |
| Render public WebUI URL | FINAL_DELIVERY_REQUIRED | Record the real mock-only Render URL after `/healthz` and a predefined public demo pass. |

## Final Delivery Gate

1. Push the final branch to GitHub and NJU GitLab.
2. Wait for the final GitHub Actions workflow and NJU GitLab `unit-test` pipeline to finish.
3. Record real run URLs, commit hashes, artifact names, and final statuses in the table above.
4. Download `nju-agent-harness-win-x64.exe` from the final GitHub Actions artifact and run the documented Windows smoke commands.
5. Build the Docker image and deploy the Render Docker Web Service with `MOCK_ONLY=true`.
6. Verify Render `/healthz` returns HTTP 200.
7. Run a predefined public mock demo through the WebUI or `/api/run-demo`.
8. Replace the README public mock-only WebUI URL field with the real Render URL.
9. Confirm `REFLECTION.md` contains a student-authored 1500-2500 Chinese-character body.
