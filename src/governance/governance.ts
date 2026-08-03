import type { Action, GovernanceDecision, GovernanceEngine, RunState } from "../types.js";
import { evaluateCommandPolicy } from "./commandPolicy.js";
import { evaluatePathPolicy } from "./pathPolicy.js";

export type GovernanceOptions = {
  workspaceRoot: string;
  requireApprovalCommands: string[];
};

export function createGovernanceEngine(options: GovernanceOptions): GovernanceEngine {
  return {
    async evaluate(action: Action, state: RunState): Promise<GovernanceDecision> {
      const pathDecision = await evaluatePathPolicy(action, options.workspaceRoot);
      if (!pathDecision.allowed) {
        return deny(pathDecision.reason);
      }

      if (action.type === "call_tool" && action.tool === "run_command") {
        const commandDecision = evaluateCommandPolicy(action.args.command, options.workspaceRoot);
        if (!commandDecision.allowed) {
          return deny(commandDecision.reason);
        }

        const approvalMatch = options.requireApprovalCommands.find((policy) => commandMatchesPolicy(action.args.command, policy));
        if (approvalMatch !== undefined) {
          const reason = `Command matches the approval policy: ${approvalMatch}.`;
          return {
            kind: "requires_approval",
            classification: "approval_required",
            reason,
            approvalRequest: { runId: state.runId, action, reason },
          };
        }
      }

      return { kind: "allow", reason: "Action is allowed." };
    },
  };
}

function deny(reason: string): GovernanceDecision {
  return { kind: "deny", classification: "guardrail_blocked", reason };
}

function commandMatchesPolicy(command: string, policy: string): boolean {
  return policy.trim().length > 0 && command.toLowerCase().includes(policy.trim().toLowerCase());
}
