import path from "node:path";

export type CommandPolicyDecision = { allowed: true } | { allowed: false; reason: string };

export function evaluateCommandPolicy(command: string, workspaceRoot: string): CommandPolicyDecision {
  const normalized = command.trim().toLowerCase();

  if (hasPrivilegeEscalation(normalized)) {
    return { allowed: false, reason: "Privilege escalation commands are denied." };
  }
  if (hasCredentialExposure(normalized)) {
    return { allowed: false, reason: "Commands that print or export credentials are denied." };
  }
  if (hasExternalRecursiveDeletion(command, workspaceRoot)) {
    return { allowed: false, reason: "Workspace-external recursive deletion is denied." };
  }
  if (hasNetworkPublication(normalized)) {
    return { allowed: false, reason: "Network publishing or deployment commands are denied." };
  }

  return { allowed: true };
}

function hasPrivilegeEscalation(command: string): boolean {
  return /(?:^|[;&|]\s*)(?:sudo|doas|pkexec|runas)(?:\s|$)/i.test(command);
}

function hasCredentialExposure(command: string): boolean {
  const sensitiveName = "(?:api[_-]?key|token|secret|password|credential)";
  return (
    command.split(/[;&|]+/).some((segment) => /^(?:printenv|env)\s*$/i.test(segment.trim())) ||
    new RegExp(`(?:printenv|env|set|export)\\s+[^\\n]*${sensitiveName}|(?:echo|write-output)\\s+[^\\n]*(?:\\$env:|\\$)${sensitiveName}`, "i").test(command)
  );
}

function hasExternalRecursiveDeletion(command: string, workspaceRoot: string): boolean {
  const resolvedWorkspace = path.resolve(workspaceRoot);
  return recursiveDeletionTargets(command).some((target) => isOutsideWorkspace(target, resolvedWorkspace));
}

function recursiveDeletionTargets(command: string): string[] {
  return command.split(/[;&|]+/).flatMap((segment) => {
    const rm = /^\s*rm\s+(.+)$/i.exec(segment);
    const rmArguments = rm?.[1];
    if (rmArguments !== undefined && hasRecursiveFlag(rmArguments)) {
      return rmTargets(rmArguments);
    }

    const removeItem = /^\s*remove-item\s+([^\s;&|]+)[^;&|]*-(?:recurse|r)\b/i.exec(segment);
    const removeItemTarget = removeItem?.[1];
    return removeItemTarget === undefined ? [] : [removeItemTarget];
  });
}

function hasRecursiveFlag(argumentsText: string): boolean {
  return /(?:^|\s)(?:-[a-z]*r[a-z]*|--recursive)(?:\s|$)/i.test(argumentsText);
}

function rmTargets(argumentsText: string): string[] {
  const targets: string[] = [];
  let optionsEnded = false;
  for (const token of argumentsText.trim().split(/\s+/)) {
    if (!optionsEnded && token === "--") {
      optionsEnded = true;
      continue;
    }
    if (!optionsEnded && token.startsWith("-")) {
      continue;
    }
    targets.push(token);
  }
  return targets;
}

function isOutsideWorkspace(target: string, resolvedWorkspace: string): boolean {
  if (target.startsWith("~")) {
    return true;
  }

  const resolvedTarget = path.resolve(resolvedWorkspace, target);
  const relative = path.relative(resolvedWorkspace, resolvedTarget);
  return relative.startsWith("..") || path.isAbsolute(relative);
}

function hasNetworkPublication(command: string): boolean {
  return /(?:^|[;&|]\s*)(?:npm|pnpm|yarn)\s+publish\b|(?:^|[;&|]\s*)(?:vercel|netlify|render|flyctl|wrangler)\s+(?:deploy|publish)\b|(?:^|[;&|]\s*)docker\s+push\b|(?:^|[;&|]\s*)gh\s+release\b/i.test(command);
}
