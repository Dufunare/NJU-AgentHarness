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
  const sensitiveName = "[a-z0-9_]*(?:api[_-]?key|token|secret|password|credential)[a-z0-9_]*";
  const segments = splitCommandSegments(command);
  return (
    (command.includes("|") && segments.some((segment) => tokenizeCommandSegment(segment)?.tokens.some(isCredentialReference)) && segments.some((segment) => tokenizeCommandSegment(segment)?.tokens.some((token) => token.toLowerCase() === "write-output"))) ||
    segments.some((segment) => {
      const parsed = tokenizeCommandSegment(segment);
      return parsed !== null && parsed.tokens.some((token, index, tokens) => {
        const lower = token.toLowerCase();
        if ((lower === "env" || lower === "printenv") && tokens.length === 1) {
          return true;
        }
        if ((lower === "env" || lower === "printenv" || lower === "set" || lower === "export") && tokens.slice(index + 1).some(isSensitiveName)) {
          return true;
        }
        if (lower === "echo" || lower === "write-output") {
          return tokens.slice(index + 1).some(isCredentialReference);
        }
        return isCredentialReference(token) && tokens[index + 1]?.toLowerCase() === "write-output";
      });
    }) ||
    new RegExp(`(?:printenv|env|set|export)\\s+[^\\n]*${sensitiveName}`, "i").test(command)
  );
}

function hasExternalRecursiveDeletion(command: string, workspaceRoot: string): boolean {
  const resolvedWorkspace = path.resolve(workspaceRoot);
  return recursiveDeletionTargets(command).some((target) => isOutsideWorkspace(target, resolvedWorkspace));
}

function recursiveDeletionTargets(command: string): string[] {
  return splitCommandSegments(command).flatMap((segment) => {
    const parsed = tokenizeCommandSegment(segment);
    if (parsed === null) {
      return mightBeRecursiveDeletion(segment) ? ["~unparseable-recursive-delete"] : [];
    }

    const [commandName, ...args] = parsed.tokens;
    const normalizedCommand = commandName?.toLowerCase();
    if (normalizedCommand === "rm" && args.some(isRmRecursiveFlag)) {
      return positionalTargets(args, isRmOption);
    }
    if (normalizedCommand === "remove-item" && args.some(isPowerShellRecursiveFlag)) {
      return powerShellRemoveItemTargets(args);
    }
    if ((normalizedCommand === "rmdir" || normalizedCommand === "rd") && args.some(isCmdRecursiveFlag)) {
      return positionalTargets(args, isCmdOption);
    }
    return [];
  });
}

function isRmRecursiveFlag(token: string): boolean {
  return /^-[a-z]*r[a-z]*$/i.test(token) || token.toLowerCase() === "--recursive";
}

function isRmOption(token: string): boolean {
  return token.startsWith("-");
}

function isPowerShellRecursiveFlag(token: string): boolean {
  return token.toLowerCase() === "-recurse" || token.toLowerCase() === "-r";
}

function isCmdRecursiveFlag(token: string): boolean {
  return token.toLowerCase() === "/s";
}

function isCmdOption(token: string): boolean {
  return token.startsWith("/") || token.startsWith("-");
}

function positionalTargets(tokens: string[], isOption: (token: string) => boolean): string[] {
  const targets: string[] = [];
  let optionsEnded = false;
  for (const token of tokens) {
    if (!optionsEnded && token === "--") {
      optionsEnded = true;
      continue;
    }
    if (!optionsEnded && isOption(token)) {
      continue;
    }
    targets.push(token);
  }
  return targets;
}

function powerShellRemoveItemTargets(tokens: string[]): string[] {
  const targets: string[] = [];
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === undefined) {
      continue;
    }
    const lower = token.toLowerCase();
    if (lower === "-path" || lower === "-literalpath") {
      const target = tokens[index + 1];
      if (target !== undefined) {
        targets.push(target);
        index += 1;
      }
      continue;
    }
    if (!token.startsWith("-")) {
      targets.push(token);
    }
  }
  return targets;
}

function isOutsideWorkspace(target: string, resolvedWorkspace: string): boolean {
  if (target.startsWith("~")) {
    return true;
  }

  const resolvedTarget = path.resolve(resolvedWorkspace, normalizePathSeparators(target));
  const relative = path.relative(resolvedWorkspace, resolvedTarget);
  return relative.startsWith("..") || path.isAbsolute(relative);
}

function normalizePathSeparators(target: string): string {
  return target.replace(/[\\/]+/g, path.sep);
}

function hasNetworkPublication(command: string): boolean {
  return /(?:^|[;&|]\s*)(?:npm|pnpm|yarn)\s+publish\b|(?:^|[;&|]\s*)(?:vercel|netlify|render|flyctl|wrangler)\s+(?:deploy|publish)\b|(?:^|[;&|]\s*)docker\s+push\b|(?:^|[;&|]\s*)gh\s+release\b/i.test(command);
}

export function commandStartsWithTokenSequence(command: string, policy: string): boolean {
  const policyTokens = tokenizeCommandSegment(policy)?.tokens.map((token) => token.toLowerCase()) ?? [];
  if (policyTokens.length === 0) {
    return false;
  }

  return splitCommandSegments(command).some((segment) => {
    const parsed = tokenizeCommandSegment(segment);
    if (parsed === null || parsed.tokens.length < policyTokens.length) {
      return false;
    }
    return policyTokens.every((token, index) => parsed.tokens[index]?.toLowerCase() === token);
  });
}

function splitCommandSegments(command: string): string[] {
  const segments: string[] = [];
  let current = "";
  let quote: "'" | '"' | undefined;
  for (let index = 0; index < command.length; index += 1) {
    const char = command[index];
    if ((char === "'" || char === '"') && quote === undefined) {
      quote = char;
      current += char;
      continue;
    }
    if (char === quote) {
      quote = undefined;
      current += char;
      continue;
    }
    if (quote === undefined && (char === ";" || char === "&" || char === "|")) {
      if (current.trim().length > 0) {
        segments.push(current);
      }
      current = "";
      continue;
    }
    current += char;
  }
  if (current.trim().length > 0) {
    segments.push(current);
  }
  return segments;
}

function tokenizeCommandSegment(segment: string): { tokens: string[] } | null {
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | undefined;
  for (let index = 0; index < segment.length; index += 1) {
    const char = segment[index];
    if (char === undefined) {
      continue;
    }
    if ((char === "'" || char === '"') && quote === undefined) {
      quote = char;
      continue;
    }
    if (char === quote) {
      quote = undefined;
      continue;
    }
    if (quote === undefined && /\s/.test(char)) {
      if (current.length > 0) {
        tokens.push(current);
        current = "";
      }
      continue;
    }
    current += char;
  }
  if (quote !== undefined) {
    return null;
  }
  if (current.length > 0) {
    tokens.push(current);
  }
  return { tokens };
}

function mightBeRecursiveDeletion(segment: string): boolean {
  return /\b(?:rm|remove-item|rmdir|rd)\b/i.test(segment) && /(?:-[a-z]*r[a-z]*|--recursive|-recurse|\/s)/i.test(segment);
}

function isSensitiveName(value: string): boolean {
  return /(?:api[_-]?key|token|secret|password|credential)/i.test(value);
}

function isCredentialReference(value: string): boolean {
  return /^\$env:[a-z0-9_]*(?:api[_-]?key|token|secret|password|credential)[a-z0-9_]*$/i.test(value)
    || /^\$\{?[a-z0-9_]*(?:api[_-]?key|token|secret|password|credential)[a-z0-9_]*\}?$/i.test(value)
    || /^%[a-z0-9_]*(?:api[_-]?key|token|secret|password|credential)[a-z0-9_]*%$/i.test(value);
}
