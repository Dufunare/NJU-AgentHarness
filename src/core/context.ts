import type { ContextMessage, HarnessConfig } from "../types.js";

const systemRules = "You are NJU-AgentHarness. Use the enabled tools and return a valid action.";

export function buildContext(
  config: HarnessConfig,
  memory: ContextMessage[],
  goal: string,
  observations: ContextMessage[] = [],
): ContextMessage[] {
  return [
    { role: "system", content: systemRules },
    { role: "system", content: JSON.stringify(configSummary(config)) },
    ...memory,
    { role: "user", content: goal },
    ...observations,
  ];
}

function configSummary(config: HarnessConfig): Record<string, unknown> {
  return {
    commandTimeoutMs: config.commandTimeoutMs,
    enabledTools: config.enabledTools,
    maxRounds: config.maxRounds,
    testCommand: config.testCommand,
    wallClockBudgetMs: config.wallClockBudgetMs,
  };
}
