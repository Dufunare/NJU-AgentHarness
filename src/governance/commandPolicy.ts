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
  return new RegExp(`(?:printenv|env|set|export)\\s+[^\\n]*${sensitiveName}|(?:echo|write-output)\\s+[^\\n]*(?:\\$env:|\\$)${sensitiveName}`, "i").test(command);
}

function hasExternalRecursiveDeletion(command: string, workspaceRoot: string): boolean {
  const rm = /(?:^|[;&|]\s*)rm\s+(?:-[a-z]*r[a-z]*|--recursive)(?:\s+--force|\s+-[a-z]*f[a-z]*)*\s+([^\s;&|]+)/i.exec(command);
  const removeItem = /(?:^|[;&|]\s*)remove-item\s+([^\s;&|]+)[^;&|]*-(?:recurse|r)\b/i.exec(command);
  const target = rm?.[1] ?? removeItem?.[1];
  if (target === undefined || !path.isAbsolute(target)) {
    return false;
  }

  const resolvedWorkspace = path.resolve(workspaceRoot);
  const resolvedTarget = path.resolve(target);
  const relative = path.relative(resolvedWorkspace, resolvedTarget);
  return relative.startsWith("..") || path.isAbsolute(relative);
}

function hasNetworkPublication(command: string): boolean {
  return /(?:^|[;&|]\s*)(?:npm|pnpm|yarn)\s+publish\b|(?:^|[;&|]\s*)(?:vercel|netlify|render|flyctl|wrangler)\s+(?:deploy|publish)\b|(?:^|[;&|]\s*)docker\s+push\b|(?:^|[;&|]\s*)gh\s+release\b/i.test(command);
}
