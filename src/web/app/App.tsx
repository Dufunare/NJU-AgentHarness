import { useEffect, useState } from "react";

type RunResult = {
  runId: string;
  status: string;
  stopReason: string;
  rounds: number;
  traceId: string;
  finalMessage?: string;
  summary: string;
  approvalId?: string;
};

type TraceEntry = {
  round: number;
  timestamp: string;
  decision?: { message: string; action: { type: string; tool?: string; args?: unknown } };
  governanceDecision?: { kind: string; classification?: string; reason: string };
  toolResult?: { tool: string; status: string; content?: string; stdout?: string; stderr?: string };
  feedbackResult?: { classification: string; severity: string; summary: string };
  approvalState?: string;
  stopReason?: string;
};

type RunResponse = { runResult: RunResult; traceEntries: TraceEntry[] };

export function App() {
  const [scenarios, setScenarios] = useState<string[]>([]);
  const [scenarioId, setScenarioId] = useState("");
  const [run, setRun] = useState<RunResponse>();
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState<string>();

  useEffect(() => {
    void request<{ scenarios: string[] }>("/api/scenarios")
      .then(({ scenarios: loadedScenarios }) => {
        setScenarios(loadedScenarios);
        setScenarioId(loadedScenarios[0] ?? "");
      })
      .catch((reason: unknown) => setError(messageFor(reason)));
  }, []);

  const startRun = async () => {
    if (scenarioId === "") return;
    setStatus("running");
    setError(undefined);
    try {
      const response = await request<RunResponse>("/api/run-demo", {
        method: "POST",
        body: JSON.stringify({ scenarioId }),
      });
      setRun(response);
      setStatus(response.runResult.status);
    } catch (reason) {
      setStatus("failed");
      setError(messageFor(reason));
    }
  };

  const resolveApproval = async (operation: "approve" | "reject") => {
    const currentRun = run?.runResult;
    if (currentRun?.approvalId === undefined) return;
    setStatus(operation === "approve" ? "approving" : "rejecting");
    setError(undefined);
    try {
      const response = await request<RunResponse>(`/api/run/${currentRun.runId}/${operation}`, {
        method: "POST",
        body: JSON.stringify({ approvalId: currentRun.approvalId }),
      });
      setRun(response);
      setStatus(response.runResult.status);
    } catch (reason) {
      setStatus("failed");
      setError(messageFor(reason));
    }
  };

  const pending = run?.runResult.status === "waiting_for_approval" && run.runResult.approvalId !== undefined;
  const resolvingApproval = status === "approving" || status === "rejecting";

  return (
    <main style={styles.page}>
      <header style={styles.header}>
        <h1 style={styles.heading}>NJU Agent Harness</h1>
        <p style={styles.subtle}>Demo run monitor</p>
      </header>

      <section aria-label="Run controls" style={styles.controls}>
        <label htmlFor="scenario">Scenario</label>
        <select id="scenario" value={scenarioId} onChange={(event) => setScenarioId(event.target.value)} disabled={status === "running"}>
          {scenarios.map((scenario) => <option key={scenario} value={scenario}>{scenario}</option>)}
        </select>
        <button type="button" onClick={() => void startRun()} disabled={scenarioId === "" || status === "running"}>Run</button>
      </section>

      <section aria-label="Run status" style={styles.panel}>
        <h2>Current status</h2>
        <output role="status" style={styles.value}>{status}</output>
        {run !== undefined && <p style={styles.summary}>{run.runResult.summary}</p>}
        {error !== undefined && <p role="alert">{error}</p>}
      </section>

      <section aria-label="Trace" style={styles.panel}>
        <h2>Trace</h2>
        {run === undefined ? <p style={styles.subtle}>No run selected.</p> : (
          <ol style={styles.traceList}>
            {run.traceEntries.map((entry, index) => <TraceRow key={`${entry.round}-${index}`} entry={entry} />)}
          </ol>
        )}
      </section>

      <section aria-label="Run outcome" style={styles.panel}>
        <h2>Outcome</h2>
        <dl style={styles.details}>
          <div><dt>Stop reason</dt><dd>{run?.runResult.stopReason ?? "-"}</dd></div>
          <div><dt>Rounds</dt><dd>{run?.runResult.rounds ?? "-"}</dd></div>
          <div><dt>Run ID</dt><dd>{run?.runResult.runId ?? "-"}</dd></div>
        </dl>
      </section>

      {pending && (
        <section aria-label="Pending approval" style={styles.panel}>
          <h2>Pending approval</h2>
          <p style={styles.summary}>Approval ID: {run.runResult.approvalId}</p>
          <div style={styles.controls}>
            <button type="button" onClick={() => void resolveApproval("approve")} disabled={resolvingApproval}>Approve</button>
            <button type="button" onClick={() => void resolveApproval("reject")} disabled={resolvingApproval}>Reject</button>
          </div>
        </section>
      )}
    </main>
  );
}

function TraceRow({ entry }: { entry: TraceEntry }) {
  return <li style={styles.traceItem}>
    <strong>Round {entry.round}</strong>
    {entry.decision !== undefined && <p>Decision: {entry.decision.message}</p>}
    {entry.decision?.action.tool !== undefined && <p>Action: {entry.decision.action.tool}</p>}
    {entry.governanceDecision !== undefined && <p>Governance: {entry.governanceDecision.classification ?? entry.governanceDecision.kind}</p>}
    {entry.toolResult !== undefined && <p>Tool: {entry.toolResult.tool} ({entry.toolResult.status})</p>}
    {entry.feedbackResult !== undefined && <p>Feedback: {entry.feedbackResult.classification}</p>}
    {entry.approvalState !== undefined && <p>Approval: {entry.approvalState}</p>}
    {entry.stopReason !== undefined && <p>Stop reason: {entry.stopReason}</p>}
  </li>;
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: { "content-type": "application/json" },
    ...init,
  });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json() as Promise<T>;
}

function messageFor(reason: unknown): string {
  return reason instanceof Error ? reason.message : "Request failed.";
}

const styles: Record<string, React.CSSProperties> = {
  page: { maxWidth: 920, margin: "0 auto", padding: "24px", fontFamily: "system-ui, sans-serif", color: "#1f2933", lineHeight: 1.5 },
  header: { borderBottom: "1px solid #cbd5df", marginBottom: "20px" },
  heading: { fontSize: "24px", fontWeight: 650, margin: 0 },
  subtle: { color: "#52606d" },
  controls: { display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" },
  panel: { borderTop: "1px solid #cbd5df", padding: "16px 0" },
  value: { fontFamily: "ui-monospace, monospace", fontWeight: 700 },
  summary: { marginBottom: 0 },
  traceList: { paddingLeft: "22px", margin: 0 },
  traceItem: { borderBottom: "1px solid #e4e7eb", padding: "10px 0" },
  details: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "12px", margin: 0 },
};
