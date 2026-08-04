import "@testing-library/jest-dom/vitest";
import { createElement } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";

import { App } from "../../src/web/app/App.js";

const runResponse = {
  runResult: {
    runId: "run-123",
    status: "waiting_for_approval",
    stopReason: "waiting_for_approval",
    rounds: 1,
    traceId: "trace-123",
    finalMessage: undefined,
    summary: "Waiting for approval.",
    approvalId: "approval-123",
  },
  traceEntries: [
    {
      round: 1,
      timestamp: "2026-08-04T00:00:00.000Z",
      decision: {
        round: 1,
        message: "Run the test suite.",
        action: { type: "call_tool", tool: "run_command", args: { command: "npm test" } },
        raw: {},
      },
      governanceDecision: {
        kind: "requires_approval",
        classification: "approval_required",
        reason: "Command requires approval.",
        approvalRequest: {},
      },
      feedbackResult: {
        classification: "approval_required",
        severity: "warning",
        summary: "Approval is needed.",
        retryRecommendation: "wait_for_approval",
        contextMessage: "Approval required.",
        fingerprint: "approval",
      },
      approvalState: "pending",
      stopReason: "waiting_for_approval",
    },
  ],
};

describe("WebUI", () => {
  test("runs a selected scenario and renders its pending approval state", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === "/api/scenarios") {
        return jsonResponse({ scenarios: ["guardrail-block", "approval-flow"] });
      }
      if (url === "/api/run-demo") {
        expect(init).toMatchObject({ method: "POST", body: JSON.stringify({ scenarioId: "approval-flow" }) });
        return jsonResponse(runResponse);
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    render(createElement(App));

    const scenario = await screen.findByLabelText("Scenario");
    fireEvent.change(scenario, { target: { value: "approval-flow" } });
    fireEvent.click(screen.getByRole("button", { name: "Run" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("waiting_for_approval"));
    expect(screen.getByText("Decision: Run the test suite.")).toBeInTheDocument();
    expect(screen.getByText("Governance: approval_required")).toBeInTheDocument();
    expect(screen.getByText("Feedback: approval_required")).toBeInTheDocument();
    expect(screen.getByText("Stop reason: waiting_for_approval")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Reject" })).toBeEnabled();
  });
});

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
}
