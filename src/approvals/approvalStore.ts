import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { redactSecrets } from "../trace/redact.js";
import { assertNoConfiguredSecrets } from "../trace/secretPolicy.js";
import type { ApprovalRequest, ApprovalStore } from "../types.js";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type StoredApproval = {
  status: ApprovalStatus;
  request: ApprovalRequest;
};

export class FileApprovalStore implements ApprovalStore {
  constructor(
    private readonly workspaceRoot: string,
    private readonly secrets: readonly string[] = [],
  ) {}

  async saveApproval(request: ApprovalRequest): Promise<void> {
    assertNoConfiguredSecrets(request, this.secrets);
    await this.write(request.runId, { status: "pending", request });
  }

  async markApproved(runId: string, approvalId: string): Promise<void> {
    await this.updateStatus(runId, approvalId, "approved");
  }

  async markRejected(runId: string, approvalId: string): Promise<void> {
    await this.updateStatus(runId, approvalId, "rejected");
  }

  async loadApproval(runId: string): Promise<StoredApproval> {
    const contents = await readFile(this.approvalPath(runId), "utf8");
    return JSON.parse(contents) as StoredApproval;
  }

  private async updateStatus(runId: string, approvalId: string, status: ApprovalStatus): Promise<void> {
    const stored = await this.loadApproval(runId);
    if (stored.request.approvalId !== approvalId) {
      throw new Error(`Approval generation mismatch for run ${runId}.`);
    }
    await this.write(runId, { ...stored, status });
  }

  private async write(runId: string, approval: StoredApproval): Promise<void> {
    await mkdir(this.approvalsDirectory(), { recursive: true });
    await writeFile(this.approvalPath(runId), `${JSON.stringify(redactSecrets(approval, this.secrets), null, 2)}\n`, "utf8");
  }

  private approvalsDirectory(): string {
    return path.join(this.workspaceRoot, ".harness", "approvals");
  }

  private approvalPath(runId: string): string {
    return path.join(this.approvalsDirectory(), `${safeRunId(runId)}.json`);
  }
}

function safeRunId(runId: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(runId)) {
    throw new Error("Run ID must contain only letters, numbers, underscores, and hyphens.");
  }
  return runId;
}
