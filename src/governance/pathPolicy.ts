import { lstat, realpath } from "node:fs/promises";
import path from "node:path";

import type { Action } from "../types.js";

export type PathPolicyDecision = { allowed: true } | { allowed: false; reason: string };

export async function evaluatePathPolicy(action: Action, workspaceRoot: string): Promise<PathPolicyDecision> {
  if (action.type !== "call_tool" || (action.tool !== "read_file" && action.tool !== "write_file")) {
    return { allowed: true };
  }

  try {
    const canonicalWorkspace = await realpath(workspaceRoot);
    const canonicalTarget = await canonicalizeTarget(canonicalWorkspace, action.args.path);
    if (!isInside(canonicalWorkspace, canonicalTarget)) {
      return { allowed: false, reason: "File path must remain inside the canonical workspace." };
    }

    if (action.tool === "write_file" && isProtectedRuntimePath(canonicalWorkspace, canonicalTarget)) {
      return { allowed: false, reason: "Agent writes to protected .harness runtime paths are denied." };
    }

    return { allowed: true };
  } catch {
    return { allowed: false, reason: "File path could not be resolved within the canonical workspace." };
  }
}

async function canonicalizeTarget(canonicalWorkspace: string, requestedPath: string): Promise<string> {
  const resolvedTarget = path.resolve(canonicalWorkspace, requestedPath);

  if (await exists(resolvedTarget)) {
    return realpath(resolvedTarget);
  }

  let existingParent = resolvedTarget;
  while (!(await exists(existingParent))) {
    const parent = path.dirname(existingParent);
    if (parent === existingParent) {
      throw new Error("No existing parent path.");
    }
    existingParent = parent;
  }

  const canonicalParent = await realpath(existingParent);
  const unresolvedSuffix = path.relative(existingParent, resolvedTarget);
  return path.resolve(canonicalParent, unresolvedSuffix);
}

async function exists(targetPath: string): Promise<boolean> {
  try {
    await lstat(targetPath);
    return true;
  } catch {
    return false;
  }
}

function isInside(parent: string, child: string): boolean {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function isProtectedRuntimePath(canonicalWorkspace: string, canonicalTarget: string): boolean {
  const protectedRoot = path.join(canonicalWorkspace, ".harness");
  return isInside(protectedRoot, canonicalTarget);
}
