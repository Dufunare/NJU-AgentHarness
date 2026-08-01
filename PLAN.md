# Coding Agent Harness V0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a minimal, complete, deterministic TypeScript/Node.js coding-agent harness with mock-first feedback-loop evidence, minimal governance, memory, credentials, CLI, WebUI, binary/Docker distribution, and dual CI.

**Architecture:** Implement a UI-agnostic `HarnessCore` consumed by CLI, WebUI, tests, and demos. Keep each mechanism in a focused module: config, LLM, credentials, governance, tools, feedback, memory, trace, core, CLI, WebUI, packaging, and CI. `ScriptedMockLLM` is the deterministic baseline; the OpenAI-compatible provider is thin and tested only through mock HTTP transport.

**Tech Stack:** Node.js 22 LTS, TypeScript strict mode, Vitest, Zod, Commander, Fastify, Vite + React + TypeScript, Open Design operational-tool guidance, Windows x64 native artifact, Linux x64 Docker, Render Docker Web Service mock-only deployment, GitHub Actions, and NJU GitLab CI.

## Global Constraints

- Do not implement MCP, Skill systems, multi-agent orchestration, parallel scheduling, read/write locking, vector memory, embedding retrieval, complex RAG, cross-project registries, full Agent OS behavior, or production-grade real provider management.
- All core tests and mechanism demos must pass without network access and without real LLM credentials.
- Normal runtime baseline is `ScriptedMockLLM`; real provider behavior is excluded from CI online tests.
- Real-provider protocol conversion must be tested through mock HTTP transport.
- `GovernanceDecision.kind` is limited to `allow`, `deny`, and `requires_approval`.
- Governance performs policy judgment and approval state transition only; it does not execute tools and does not depend on the LLM.
- Command timeout is represented by `ToolResult.status = "timeout"` and `FeedbackResult.classification = "timeout"`.
- Run budget exits are represented by `RunStopReason.max_rounds` or `RunStopReason.wall_clock_budget_exceeded`.
- Passing tests are feedback only; completion requires an explicit subsequent `done` action.
- `invalid_action` is feedback and does not directly stop the run; repeated invalid actions stop through retry/no-progress policy.
- Memory, trace, and pending approvals default to protected `.harness/` paths; agent-requested `write_file` cannot modify `.harness/`.
- Credentials must be stored through `CredentialStore`; config stores only `credentialRef`, never raw keys.
- Public WebUI deployment is mock-only, predefined-scenario-only, disposable-workspace-only, outbound-network-disabled, command-allowlisted, and must not accept arbitrary scripts, paths, commands, uploads, or real provider credentials.
- Every task must follow TDD: write failing tests first, run and observe failure, implement the minimum, then run passing verification.

---

## File Structure

Create the implementation under `src/` with tests under `tests/`.

```text
package.json                         npm scripts and dependencies
tsconfig.json                        strict TypeScript compiler config
vitest.config.ts                     Vitest config
harness.config.example.json          documented sample config
src/types.ts                         shared domain types
src/config/schema.ts                 Zod config schema
src/config/loadConfig.ts             config loading and normalization
src/trace/redact.ts                  redaction helpers
src/trace/traceStore.ts              incremental trace persistence
src/llm/provider.ts                  LLMProvider contract
src/llm/scriptedMock.ts              ScriptedMockLLM with input assertions
src/llm/openaiCompatible.ts          thin provider with injectable HTTP transport
src/credentials/store.ts             CredentialStore interface and fallback routing
src/credentials/osKeychain.ts        Windows x64 OS keychain adapter
src/credentials/envStore.ts          env and .env fallbacks
src/governance/pathPolicy.ts         workspace and protected-path checks
src/governance/commandPolicy.ts      dangerous command classifier
src/governance/governance.ts         GovernanceDecision policy engine
src/approvals/approvalStore.ts       pending approval persistence
src/tools/toolTypes.ts               tool interfaces
src/tools/fileTools.ts               read_file/write_file
src/tools/commandTools.ts            run_command/run_tests
src/feedback/fingerprint.ts          stable fingerprints
src/feedback/classifier.ts           feedback classifications
src/feedback/retryPolicy.ts          retry and no-progress policy
src/memory/memoryStore.ts            project_notes/checkpoints JSON store
src/core/context.ts                  deterministic context assembly
src/core/harnessCore.ts              agent loop and resume approval flow
src/cli/index.ts                     Commander CLI
src/web/server.ts                    Fastify API over HarnessCore
src/web/app/                         Vite React WebUI
src/demos/scenarios.ts               predefined deterministic mock scenarios
scripts/build-binary.mjs             Windows x64 artifact build command
Dockerfile                           Linux x64 container startup
.github/workflows/ci.yml             GitHub Actions offline CI
.gitlab-ci.yml                       GitLab CI with unit-test job
README.md                            usage, security, distribution, deployment
AGENT_LOG.md                         process log
SPEC_PROCESS.md                      spec/plan process record
```

## Dependency Graph

Tasks 1-4 are foundation and mostly sequential. Tasks 5-8 can be parallel after Task 4. Tasks 9-12 depend on the core interfaces. Tasks 13-15 depend on CLI/WebUI/demo behavior. Task 16 is final docs/process closure.

```text
1 project setup
  -> 2 shared types/config
  -> 3 trace/redaction
  -> 4 LLM providers
  -> 5 credentials
  -> 6 governance
  -> 7 tools
  -> 8 feedback/memory
  -> 9 HarnessCore
  -> 10 CLI/demos
  -> 11 WebUI/API
  -> 12 packaging/Docker
  -> 13 CI
  -> 14 README/final docs
  -> 15 mechanism acceptance tests
  -> 16 process log finalization
```

### Task 1: Project Tooling Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/types.ts`
- Create: `tests/smoke/tooling.test.ts`

**Interfaces:**
- Produces: TypeScript project with `npm test`, `npm run typecheck`, `npm run build`, and strict mode.
- Produces: `src/types.ts` exports shared type names that subsequent tasks extend through the contracts defined in this plan.

- [ ] **Step 1: Write failing tooling smoke test**

Create `tests/smoke/tooling.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { VERSION_MARKER } from "../../src/types";

describe("tooling scaffold", () => {
  it("loads TypeScript source through Vitest", () => {
    expect(VERSION_MARKER).toBe("harness-v0");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/smoke/tooling.test.ts`

Expected: FAIL because `package.json`, Vitest, or `src/types.ts` does not exist.

- [ ] **Step 3: Add minimal tooling files**

Create `package.json`:

```json
{
  "name": "nju-agent-harness",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=22"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "test": "vitest run",
    "demo": "node dist/cli/index.js demo",
    "ci:offline": "npm run typecheck && npm test"
  },
  "dependencies": {
    "@fastify/static": "^8.1.0",
    "commander": "^12.1.0",
    "dotenv": "^16.4.7",
    "fastify": "^5.2.1",
    "keytar": "^7.9.0",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@types/node": "^22.10.2",
    "@vitejs/plugin-react": "^4.3.4",
    "@yao-pkg/pkg": "^6.3.2",
    "typescript": "^5.7.2",
    "vite": "^6.0.5",
    "vitest": "^2.1.8",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  }
}
```

Create `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "outDir": "dist",
    "rootDir": ".",
    "types": ["node", "vitest/globals"]
  },
  "include": ["src/**/*.ts", "tests/**/*.ts", "vitest.config.ts"]
}
```

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    restoreMocks: true
  }
});
```

Create `src/types.ts`:

```ts
export const VERSION_MARKER = "harness-v0";
```

- [ ] **Step 4: Run smoke test and typecheck**

Run: `npm test -- tests/smoke/tooling.test.ts`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add package.json tsconfig.json vitest.config.ts src/types.ts tests/smoke/tooling.test.ts
git commit -m "chore: scaffold typescript tooling"
```

### Task 2: Shared Types and Config Schema

**Files:**
- Modify: `src/types.ts`
- Create: `src/config/schema.ts`
- Create: `src/config/loadConfig.ts`
- Create: `harness.config.example.json`
- Test: `tests/config/config.test.ts`

**Interfaces:**
- Produces: `HarnessConfig`, `loadConfig(path: string): Promise<HarnessConfig>`.
- Produces: discriminated unions for `Action`, `GovernanceDecision`, `ToolResult`, `FeedbackResult`, `RunStopReason`, and `TraceEntry`.

- [ ] **Step 1: Write failing config/type tests**

Create `tests/config/config.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { loadConfig } from "../../src/config/loadConfig";

describe("config loading", () => {
  it("loads and normalizes a valid harness.config.json", async () => {
    const dir = await mkdtemp(join(tmpdir(), "harness-config-"));
    const configPath = join(dir, "harness.config.json");
    await writeFile(configPath, JSON.stringify({
      workspaceRoot: dir,
      enabledTools: ["read_file", "write_file", "run_command", "run_tests"],
      commandTimeoutMs: 1000,
      maxRounds: 8,
      wallClockBudgetMs: 30000,
      feedbackRetryPolicy: { noProgressThreshold: 2 },
      approvalPolicy: { requireApprovalCommands: ["npm publish"] },
      llm: { provider: "scripted_mock", mockScriptPath: "mock.json" },
      memory: { path: ".harness/memory.json" },
      trace: { path: ".harness/traces" }
    }), "utf8");

    const config = await loadConfig(configPath);

    expect(config.maxRounds).toBe(8);
    expect(config.llm.provider).toBe("scripted_mock");
    expect(config.enabledTools).toContain("run_tests");
  });

  it("rejects raw provider keys in config", async () => {
    const dir = await mkdtemp(join(tmpdir(), "harness-config-"));
    const configPath = join(dir, "harness.config.json");
    await writeFile(configPath, JSON.stringify({
      workspaceRoot: dir,
      enabledTools: ["read_file"],
      commandTimeoutMs: 1000,
      maxRounds: 2,
      wallClockBudgetMs: 30000,
      feedbackRetryPolicy: { noProgressThreshold: 2 },
      approvalPolicy: { requireApprovalCommands: [] },
      llm: {
        provider: "openai_compatible",
        credentialRef: "openai-main",
        apiKey: "sk-should-not-be-here"
      },
      memory: { path: ".harness/memory.json" },
      trace: { path: ".harness/traces" }
    }), "utf8");

    await expect(loadConfig(configPath)).rejects.toThrow(/raw API keys/i);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/config/config.test.ts`

Expected: FAIL because config modules are missing.

- [ ] **Step 3: Define shared types**

Replace `src/types.ts` with:

```ts
export const VERSION_MARKER = "harness-v0";

export type ToolName = "read_file" | "write_file" | "run_command" | "run_tests";
export type LlmProviderName = "scripted_mock" | "openai_compatible";

export type Action =
  | { type: "done"; summary: string }
  | { type: "call_tool"; tool: ToolName; args: Record<string, unknown> }
  | { type: "invalid"; reason: string; raw: unknown };

export type AgentDecision = {
  round: number;
  message: string;
  action: Action;
  raw?: unknown;
};

export type GovernanceDecision =
  | { kind: "allow"; reason: string; classification?: undefined; approvalRequest?: undefined }
  | { kind: "deny"; reason: string; classification: "guardrail_blocked"; approvalRequest?: undefined }
  | { kind: "requires_approval"; reason: string; classification: "approval_required"; approvalRequest: { runId: string; action: Action } };

export type ToolResult = {
  tool: ToolName;
  status: "success" | "failure" | "timeout";
  content?: string;
  stdout?: string;
  stderr?: string;
  exitCode?: number | null;
  durationMs: number;
};

export type FeedbackClassification =
  | "pass"
  | "test_failure"
  | "command_error"
  | "guardrail_blocked"
  | "approval_required"
  | "approval_rejected"
  | "timeout"
  | "invalid_action"
  | "no_progress"
  | "fatal_error";

export type FeedbackResult = {
  classification: FeedbackClassification;
  severity: "info" | "warning" | "error";
  summary: string;
  retryRecommendation: "continue" | "retry" | "stop" | "wait_for_approval";
  contextMessage: string;
  fingerprint: string;
};

export type RunStopReason =
  | "completed"
  | "waiting_for_approval"
  | "rejected"
  | "no_progress"
  | "max_rounds"
  | "wall_clock_budget_exceeded"
  | "fatal_error";

export type HarnessConfig = {
  workspaceRoot: string;
  enabledTools: ToolName[];
  commandTimeoutMs: number;
  maxRounds: number;
  wallClockBudgetMs: number;
  feedbackRetryPolicy: { noProgressThreshold: number };
  approvalPolicy: { requireApprovalCommands: string[] };
  llm:
    | { provider: "scripted_mock"; mockScriptPath: string }
    | { provider: "openai_compatible"; baseUrl: string; model: string; credentialRef: string; timeoutMs: number };
  memory: { path: string };
  trace: { path: string };
};

export type TraceEntry = {
  round: number;
  decision?: AgentDecision;
  governanceDecision?: GovernanceDecision;
  toolResult?: ToolResult;
  feedbackResult?: FeedbackResult;
  approvalState?: "none" | "pending" | "approved" | "rejected";
  stopReason?: RunStopReason;
  timestamp: string;
};
```

- [ ] **Step 4: Implement schema and loader**

Create `src/config/schema.ts`:

```ts
import { z } from "zod";

export const toolNameSchema = z.enum(["read_file", "write_file", "run_command", "run_tests"]);

export const harnessConfigSchema = z.object({
  workspaceRoot: z.string().min(1),
  enabledTools: z.array(toolNameSchema).min(1),
  commandTimeoutMs: z.number().int().positive(),
  maxRounds: z.number().int().positive(),
  wallClockBudgetMs: z.number().int().positive(),
  feedbackRetryPolicy: z.object({
    noProgressThreshold: z.number().int().positive()
  }),
  approvalPolicy: z.object({
    requireApprovalCommands: z.array(z.string())
  }),
  llm: z.discriminatedUnion("provider", [
    z.object({
      provider: z.literal("scripted_mock"),
      mockScriptPath: z.string().min(1)
    }),
    z.object({
      provider: z.literal("openai_compatible"),
      baseUrl: z.string().url(),
      model: z.string().min(1),
      credentialRef: z.string().min(1),
      timeoutMs: z.number().int().positive()
    })
  ]),
  memory: z.object({ path: z.string().min(1) }),
  trace: z.object({ path: z.string().min(1) })
}).strict();

export type HarnessConfigInput = z.input<typeof harnessConfigSchema>;
```

Create `src/config/loadConfig.ts`:

```ts
import { readFile } from "node:fs/promises";
import { harnessConfigSchema } from "./schema";
import type { HarnessConfig } from "../types";

const forbiddenKeyNames = new Set(["apiKey", "token", "secret", "password"]);

function rejectRawSecrets(value: unknown, path: string[] = []): void {
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    const lowered = key.toLowerCase();
    if (forbiddenKeyNames.has(key) || lowered.includes("apikey")) {
      throw new Error(`raw API keys or secrets are not allowed in config at ${[...path, key].join(".")}`);
    }
    rejectRawSecrets(child, [...path, key]);
  }
}

export async function loadConfig(path: string): Promise<HarnessConfig> {
  const raw = JSON.parse(await readFile(path, "utf8")) as unknown;
  rejectRawSecrets(raw);
  return harnessConfigSchema.parse(raw) as HarnessConfig;
}
```

Create `harness.config.example.json`:

```json
{
  "workspaceRoot": ".",
  "enabledTools": ["read_file", "write_file", "run_command", "run_tests"],
  "commandTimeoutMs": 5000,
  "maxRounds": 8,
  "wallClockBudgetMs": 30000,
  "feedbackRetryPolicy": { "noProgressThreshold": 2 },
  "approvalPolicy": { "requireApprovalCommands": ["npm publish"] },
  "llm": { "provider": "scripted_mock", "mockScriptPath": "examples/mock-script.json" },
  "memory": { "path": ".harness/memory.json" },
  "trace": { "path": ".harness/traces" }
}
```

- [ ] **Step 5: Run tests and typecheck**

Run: `npm test -- tests/config/config.test.ts`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/types.ts src/config/schema.ts src/config/loadConfig.ts harness.config.example.json tests/config/config.test.ts
git commit -m "feat: add harness config schema"
```

### Task 3: Redaction and Incremental Trace Store

**Files:**
- Create: `src/trace/redact.ts`
- Create: `src/trace/traceStore.ts`
- Test: `tests/trace/trace.test.ts`

**Interfaces:**
- Produces: `redactSecrets(value: unknown, secrets: string[]): unknown`.
- Produces: `TraceStore.append(entry: TraceEntry): Promise<void>` and `TraceStore.readAll(): Promise<TraceEntry[]>`.

- [ ] **Step 1: Write failing trace tests**

Create `tests/trace/trace.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { redactSecrets } from "../../src/trace/redact";
import { FileTraceStore } from "../../src/trace/traceStore";

describe("trace redaction and persistence", () => {
  it("redacts secrets and raw provider content", () => {
    const redacted = redactSecrets({
      apiKey: "sk-real",
      decision: { raw: { text: "secret sk-real" }, message: "ok" }
    }, ["sk-real"]);

    expect(JSON.stringify(redacted)).not.toContain("sk-real");
    expect(JSON.stringify(redacted)).not.toContain("secret");
  });

  it("persists every appended trace entry incrementally", async () => {
    const dir = await mkdtemp(join(tmpdir(), "trace-store-"));
    const store = new FileTraceStore(dir, "run-1", []);

    await store.append({ round: 1, timestamp: "2026-08-01T00:00:00.000Z" });
    await store.append({ round: 2, stopReason: "completed", timestamp: "2026-08-01T00:00:01.000Z" });

    const entries = await store.readAll();
    expect(entries.map((entry) => entry.round)).toEqual([1, 2]);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/trace/trace.test.ts`

Expected: FAIL because trace modules are missing.

- [ ] **Step 3: Implement redaction**

Create `src/trace/redact.ts`:

```ts
const secretKeyPattern = /apikey|api_key|token|secret|password|raw/i;

export function redactSecrets(value: unknown, secrets: string[]): unknown {
  if (typeof value === "string") {
    return secrets.reduce((text, secret) => text.split(secret).join("[REDACTED]"), value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item, secrets));
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      result[key] = secretKeyPattern.test(key) ? "[REDACTED]" : redactSecrets(child, secrets);
    }
    return result;
  }
  return value;
}
```

- [ ] **Step 4: Implement trace store**

Create `src/trace/traceStore.ts`:

```ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { TraceEntry } from "../types";
import { redactSecrets } from "./redact";

export class FileTraceStore {
  private readonly filePath: string;

  constructor(private readonly traceDir: string, private readonly runId: string, private readonly secrets: string[]) {
    this.filePath = join(traceDir, `${runId}.jsonl`);
  }

  async append(entry: TraceEntry): Promise<void> {
    await mkdir(this.traceDir, { recursive: true });
    const redacted = redactSecrets(entry, this.secrets);
    const previous = await this.readRaw();
    await writeFile(this.filePath, `${previous}${JSON.stringify(redacted)}\n`, "utf8");
  }

  async readAll(): Promise<TraceEntry[]> {
    const raw = await this.readRaw();
    return raw.trim().length === 0
      ? []
      : raw.trim().split("\n").map((line) => JSON.parse(line) as TraceEntry);
  }

  private async readRaw(): Promise<string> {
    try {
      return await readFile(this.filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
      throw error;
    }
  }
}
```

- [ ] **Step 5: Run tests**

Run: `npm test -- tests/trace/trace.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/trace/redact.ts src/trace/traceStore.ts tests/trace/trace.test.ts
git commit -m "feat: add redacted trace store"
```

### Task 4: LLM Providers and Input-Asserting Scripted Mock

**Files:**
- Create: `src/llm/provider.ts`
- Create: `src/llm/scriptedMock.ts`
- Create: `src/llm/openaiCompatible.ts`
- Test: `tests/llm/scriptedMock.test.ts`
- Test: `tests/llm/openaiCompatible.test.ts`

**Interfaces:**
- Produces: `LLMProvider.next(input: LlmInput): Promise<LlmOutput>`.
- Produces: `ScriptedMockLLM` that asserts context before responding.
- Produces: `OpenAICompatibleProvider` using injected `HttpTransport`.

- [ ] **Step 1: Write failing ScriptedMockLLM tests**

Create `tests/llm/scriptedMock.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { ScriptedMockLLM } from "../../src/llm/scriptedMock";

describe("ScriptedMockLLM", () => {
  it("requires expected feedback to be present before returning a corrective action", async () => {
    const llm = new ScriptedMockLLM([{
      expect: { feedbackClassification: "test_failure", contextContains: "TEST_FAILURE" },
      respond: {
        message: "I will fix it.",
        action: { type: "call_tool", tool: "write_file", args: { path: "src/a.ts", content: "ok" } }
      }
    }]);

    await expect(llm.next({
      context: [{ role: "user", content: "no feedback yet" }],
      toolMenu: ["write_file"]
    })).rejects.toThrow(/expected feedbackClassification/i);

    const output = await llm.next({
      context: [{ role: "user", content: "TEST_FAILURE classification=test_failure" }],
      toolMenu: ["write_file"]
    });

    expect(output.action.type).toBe("call_tool");
  });
});
```

- [ ] **Step 2: Write failing OpenAI-compatible provider tests**

Create `tests/llm/openaiCompatible.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { OpenAICompatibleProvider } from "../../src/llm/openaiCompatible";

describe("OpenAICompatibleProvider", () => {
  it("converts one non-streaming request through mock HTTP transport", async () => {
    const provider = new OpenAICompatibleProvider({
      baseUrl: "https://example.test/v1",
      model: "mock-model",
      credential: "sk-test",
      timeoutMs: 1000,
      transport: async (request) => {
        expect(request.url).toBe("https://example.test/v1/chat/completions");
        expect(request.body.stream).toBe(false);
        return {
          status: 200,
          body: {
            choices: [{
              message: {
                content: JSON.stringify({
                  message: "done",
                  action: { type: "done", summary: "ok" }
                })
              }
            }]
          }
        };
      }
    });

    const output = await provider.next({ context: [{ role: "user", content: "goal" }], toolMenu: [] });
    expect(output.action.type).toBe("done");
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- tests/llm/scriptedMock.test.ts tests/llm/openaiCompatible.test.ts`

Expected: FAIL because LLM modules are missing.

- [ ] **Step 4: Implement provider contract**

Create `src/llm/provider.ts`:

```ts
import type { Action } from "../types";

export type ContextMessage = { role: "system" | "user" | "assistant"; content: string };

export type LlmInput = {
  context: ContextMessage[];
  toolMenu: string[];
};

export type LlmOutput = {
  message: string;
  action: Action;
  raw?: unknown;
};

export interface LLMProvider {
  next(input: LlmInput): Promise<LlmOutput>;
}
```

- [ ] **Step 5: Implement ScriptedMockLLM**

Create `src/llm/scriptedMock.ts`:

```ts
import type { FeedbackClassification } from "../types";
import type { LLMProvider, LlmInput, LlmOutput } from "./provider";

type MockExpect = {
  feedbackClassification?: FeedbackClassification;
  contextContains?: string;
  lastTool?: string;
  lastStopReason?: string;
};

export type MockStep = {
  expect?: MockExpect;
  respond: LlmOutput;
};

export class ScriptedMockLLM implements LLMProvider {
  private index = 0;

  constructor(private readonly steps: MockStep[]) {}

  async next(input: LlmInput): Promise<LlmOutput> {
    const step = this.steps[this.index];
    if (!step) throw new Error(`ScriptedMockLLM exhausted at step ${this.index}`);
    this.assertExpectations(step.expect ?? {}, input);
    this.index += 1;
    return step.respond;
  }

  private assertExpectations(expect: MockExpect, input: LlmInput): void {
    const text = input.context.map((message) => message.content).join("\n");
    if (expect.contextContains && !text.includes(expect.contextContains)) {
      throw new Error(`expected contextContains ${expect.contextContains}`);
    }
    if (expect.feedbackClassification && !text.includes(`classification=${expect.feedbackClassification}`)) {
      throw new Error(`expected feedbackClassification ${expect.feedbackClassification}`);
    }
    if (expect.lastTool && !text.includes(`tool=${expect.lastTool}`)) {
      throw new Error(`expected lastTool ${expect.lastTool}`);
    }
    if (expect.lastStopReason && !text.includes(`stopReason=${expect.lastStopReason}`)) {
      throw new Error(`expected lastStopReason ${expect.lastStopReason}`);
    }
  }
}
```

- [ ] **Step 6: Implement OpenAI-compatible provider**

Create `src/llm/openaiCompatible.ts`:

```ts
import type { LLMProvider, LlmInput, LlmOutput } from "./provider";

export type HttpRequest = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
  timeoutMs: number;
};

export type HttpResponse = {
  status: number;
  body: unknown;
};

export type HttpTransport = (request: HttpRequest) => Promise<HttpResponse>;

export class OpenAICompatibleProvider implements LLMProvider {
  constructor(private readonly options: {
    baseUrl: string;
    model: string;
    credential: string;
    timeoutMs: number;
    transport: HttpTransport;
  }) {}

  async next(input: LlmInput): Promise<LlmOutput> {
    const response = await this.options.transport({
      url: `${this.options.baseUrl.replace(/\/$/, "")}/chat/completions`,
      timeoutMs: this.options.timeoutMs,
      headers: {
        authorization: `Bearer ${this.options.credential}`,
        "content-type": "application/json"
      },
      body: {
        model: this.options.model,
        stream: false,
        messages: input.context.map((message) => ({ role: message.role, content: message.content })),
        tools: input.toolMenu
      }
    });
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`openai-compatible provider error status=${response.status}`);
    }
    const content = ((response.body as { choices?: Array<{ message?: { content?: string } }> }).choices?.[0]?.message?.content);
    if (!content) throw new Error("openai-compatible provider returned empty content");
    return JSON.parse(content) as LlmOutput;
  }
}
```

- [ ] **Step 7: Run LLM tests**

Run: `npm test -- tests/llm/scriptedMock.test.ts tests/llm/openaiCompatible.test.ts`

Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/llm/provider.ts src/llm/scriptedMock.ts src/llm/openaiCompatible.ts tests/llm/scriptedMock.test.ts tests/llm/openaiCompatible.test.ts
git commit -m "feat: add llm providers"
```

### Task 5: CredentialStore and First-Run Credential Onboarding

**Files:**
- Create: `src/credentials/store.ts`
- Create: `src/credentials/osKeychain.ts`
- Create: `src/credentials/envStore.ts`
- Test: `tests/credentials/credentials.test.ts`

**Interfaces:**
- Produces: `CredentialStore` with `set`, `status`, `clear`, and `resolve`.
- Produces: `ensureCredential(ref, options)` that supports interactive hidden onboarding and non-interactive pre-LLM failure.

- [ ] **Step 1: Write failing credential tests**

Create `tests/credentials/credentials.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { InMemoryCredentialStore, ensureCredential } from "../../src/credentials/store";

describe("CredentialStore", () => {
  it("sets, reports, resolves, and clears credentials without returning secrets in status", async () => {
    const store = new InMemoryCredentialStore();
    await store.set("openai-main", "sk-secret");

    expect(await store.status("openai-main")).toEqual({ ref: "openai-main", present: true, source: "memory" });
    expect(await store.resolve("openai-main")).toBe("sk-secret");

    await store.clear("openai-main");
    expect((await store.status("openai-main")).present).toBe(false);
  });

  it("fails before LLM call in non-interactive mode when credential is missing", async () => {
    const store = new InMemoryCredentialStore();
    await expect(ensureCredential("openai-main", {
      store,
      interactive: false,
      hiddenPrompt: async () => "unused"
    })).rejects.toThrow(/provider credential set/);
  });
});
```

- [ ] **Step 2: Run credential tests to verify they fail**

Run: `npm test -- tests/credentials/credentials.test.ts`

Expected: FAIL because credential modules are missing.

- [ ] **Step 3: Implement credential store contract and in-memory test store**

Create `src/credentials/store.ts`:

```ts
export type CredentialStatus = {
  ref: string;
  present: boolean;
  source: "os_keychain" | "environment" | "dotenv" | "memory";
};

export interface CredentialStore {
  set(ref: string, value: string): Promise<void>;
  status(ref: string): Promise<CredentialStatus>;
  clear(ref: string): Promise<void>;
  resolve(ref: string): Promise<string | undefined>;
}

export class InMemoryCredentialStore implements CredentialStore {
  private readonly values = new Map<string, string>();

  async set(ref: string, value: string): Promise<void> {
    this.values.set(ref, value);
  }

  async status(ref: string): Promise<CredentialStatus> {
    return { ref, present: this.values.has(ref), source: "memory" };
  }

  async clear(ref: string): Promise<void> {
    this.values.delete(ref);
  }

  async resolve(ref: string): Promise<string | undefined> {
    return this.values.get(ref);
  }
}

export async function ensureCredential(ref: string, options: {
  store: CredentialStore;
  interactive: boolean;
  hiddenPrompt: (message: string) => Promise<string>;
}): Promise<string> {
  const existing = await options.store.resolve(ref);
  if (existing) return existing;
  if (!options.interactive) {
    throw new Error(`missing credential ${ref}; run provider credential set ${ref}`);
  }
  const value = await options.hiddenPrompt(`Enter credential for ${ref}: `);
  await options.store.set(ref, value);
  return value;
}
```

- [ ] **Step 4: Add OS keychain and env fallback shells**

Create `src/credentials/osKeychain.ts`:

```ts
import keytar from "keytar";
import type { CredentialStatus, CredentialStore } from "./store";

const serviceName = "NJU-AgentHarness";

export class WindowsCredentialStore implements CredentialStore {
  async set(ref: string, value: string): Promise<void> {
    if (!value) throw new Error("credential value cannot be empty");
    await keytar.setPassword(serviceName, ref, value);
  }

  async status(ref: string): Promise<CredentialStatus> {
    return { ref, present: Boolean(await this.resolve(ref)), source: "os_keychain" };
  }

  async clear(ref: string): Promise<void> {
    await keytar.deletePassword(serviceName, ref);
  }

  async resolve(ref: string): Promise<string | undefined> {
    return (await keytar.getPassword(serviceName, ref)) ?? undefined;
  }
}
```

Create `src/credentials/envStore.ts`:

```ts
import type { CredentialStatus, CredentialStore } from "./store";

export class EnvironmentCredentialStore implements CredentialStore {
  constructor(private readonly env: NodeJS.ProcessEnv = process.env) {}

  async set(): Promise<void> {
    throw new Error("environment credential fallback is read-only");
  }

  async status(ref: string): Promise<CredentialStatus> {
    return { ref, present: Boolean(this.env[ref]), source: "environment" };
  }

  async clear(): Promise<void> {
    throw new Error("environment credential fallback is read-only");
  }

  async resolve(ref: string): Promise<string | undefined> {
    return this.env[ref];
  }
}
```

- [ ] **Step 5: Run credential tests**

Run: `npm test -- tests/credentials/credentials.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/credentials/store.ts src/credentials/osKeychain.ts src/credentials/envStore.ts tests/credentials/credentials.test.ts
git commit -m "feat: add credential store contract"
```

### Task 6: Governance Policies and Approval State

**Files:**
- Create: `src/governance/pathPolicy.ts`
- Create: `src/governance/commandPolicy.ts`
- Create: `src/governance/governance.ts`
- Create: `src/approvals/approvalStore.ts`
- Test: `tests/governance/governance.test.ts`
- Test: `tests/approvals/approval.test.ts`

**Interfaces:**
- Produces: `evaluateGovernance(action, context): Promise<GovernanceDecision>`.
- Produces: `FileApprovalStore.createPending`, `approve`, `reject`, `read`.

- [ ] **Step 1: Write failing governance tests**

Create `tests/governance/governance.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtemp, symlink } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { evaluateGovernance } from "../../src/governance/governance";

describe("governance", () => {
  it("denies workspace path escapes before tool execution", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "gov-workspace-"));
    const decision = await evaluateGovernance({
      type: "call_tool",
      tool: "read_file",
      args: { path: "../outside.txt" }
    }, {
      runId: "run-1",
      workspaceRoot: workspace,
      requireApprovalCommands: []
    });

    expect(decision.kind).toBe("deny");
    expect(decision.classification).toBe("guardrail_blocked");
  });

  it("requires approval for configured command patterns", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "gov-workspace-"));
    const decision = await evaluateGovernance({
      type: "call_tool",
      tool: "run_command",
      args: { command: "npm publish" }
    }, {
      runId: "run-2",
      workspaceRoot: workspace,
      requireApprovalCommands: ["npm publish"]
    });

    expect(decision.kind).toBe("requires_approval");
  });

  it("denies protected .harness writes", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "gov-workspace-"));
    const decision = await evaluateGovernance({
      type: "call_tool",
      tool: "write_file",
      args: { path: ".harness/memory.json", content: "{}" }
    }, {
      runId: "run-3",
      workspaceRoot: workspace,
      requireApprovalCommands: []
    });

    expect(decision.kind).toBe("deny");
  });
});
```

- [ ] **Step 2: Write failing approval store tests**

Create `tests/approvals/approval.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { FileApprovalStore } from "../../src/approvals/approvalStore";

describe("approval store", () => {
  it("persists pending approval then approves it", async () => {
    const dir = await mkdtemp(join(tmpdir(), "approval-"));
    const store = new FileApprovalStore(dir);
    await store.createPending("run-1", { type: "done", summary: "noop" });

    expect((await store.read("run-1"))?.state).toBe("pending");
    await store.approve("run-1");
    expect((await store.read("run-1"))?.state).toBe("approved");
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- tests/governance/governance.test.ts tests/approvals/approval.test.ts`

Expected: FAIL because governance modules are missing.

- [ ] **Step 4: Implement path and command policy**

Create `src/governance/pathPolicy.ts`:

```ts
import { realpath } from "node:fs/promises";
import { resolve, sep } from "node:path";

export async function isWithinWorkspace(workspaceRoot: string, requestedPath: string): Promise<boolean> {
  const root = await realpath(workspaceRoot);
  const candidate = resolve(root, requestedPath);
  const normalized = candidate === root || candidate.startsWith(`${root}${sep}`);
  return normalized;
}

export function isProtectedHarnessPath(path: string): boolean {
  return path === ".harness" || path.startsWith(".harness/") || path.startsWith(".harness\\");
}
```

Create `src/governance/commandPolicy.ts`:

```ts
const dangerousPatterns = [
  /\brm\s+-rf\s+\//,
  /\bdel\s+\/s\b/i,
  /\bformat\b/i,
  /\bsudo\b/,
  /\bsetx\b.*(key|token|secret)/i,
  /\bnpm\s+publish\b/,
  /\bdocker\s+push\b/
];

export function classifyCommand(command: string, approvalPatterns: string[]): "allow" | "deny" | "requires_approval" {
  if (dangerousPatterns.some((pattern) => pattern.test(command))) {
    return approvalPatterns.includes(command) ? "requires_approval" : "deny";
  }
  if (approvalPatterns.some((pattern) => command.includes(pattern))) return "requires_approval";
  return "allow";
}
```

- [ ] **Step 5: Implement governance engine and approvals**

Create `src/governance/governance.ts`:

```ts
import type { Action, GovernanceDecision } from "../types";
import { classifyCommand } from "./commandPolicy";
import { isProtectedHarnessPath, isWithinWorkspace } from "./pathPolicy";

export async function evaluateGovernance(action: Action, context: {
  runId: string;
  workspaceRoot: string;
  requireApprovalCommands: string[];
}): Promise<GovernanceDecision> {
  if (action.type !== "call_tool") return { kind: "allow", reason: "non-tool action" };

  if (action.tool === "read_file" || action.tool === "write_file") {
    const path = String(action.args.path ?? "");
    if (isProtectedHarnessPath(path)) {
      return { kind: "deny", classification: "guardrail_blocked", reason: "protected .harness path" };
    }
    if (!(await isWithinWorkspace(context.workspaceRoot, path))) {
      return { kind: "deny", classification: "guardrail_blocked", reason: "path escapes workspace" };
    }
  }

  if (action.tool === "run_command" || action.tool === "run_tests") {
    const command = String(action.args.command ?? "");
    const classification = classifyCommand(command, context.requireApprovalCommands);
    if (classification === "deny") {
      return { kind: "deny", classification: "guardrail_blocked", reason: "dangerous command blocked" };
    }
    if (classification === "requires_approval") {
      return {
        kind: "requires_approval",
        classification: "approval_required",
        reason: "command requires approval",
        approvalRequest: { runId: context.runId, action }
      };
    }
  }

  return { kind: "allow", reason: "policy allowed" };
}
```

Create `src/approvals/approvalStore.ts`:

```ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Action } from "../types";

export type ApprovalRecord = { runId: string; action: Action; state: "pending" | "approved" | "rejected" };

export class FileApprovalStore {
  constructor(private readonly dir: string) {}

  async createPending(runId: string, action: Action): Promise<void> {
    await this.write({ runId, action, state: "pending" });
  }

  async approve(runId: string): Promise<void> {
    const record = await this.requireRecord(runId);
    await this.write({ ...record, state: "approved" });
  }

  async reject(runId: string): Promise<void> {
    const record = await this.requireRecord(runId);
    await this.write({ ...record, state: "rejected" });
  }

  async read(runId: string): Promise<ApprovalRecord | undefined> {
    try {
      return JSON.parse(await readFile(this.path(runId), "utf8")) as ApprovalRecord;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  }

  private async requireRecord(runId: string): Promise<ApprovalRecord> {
    const record = await this.read(runId);
    if (!record) throw new Error(`approval ${runId} not found`);
    return record;
  }

  private async write(record: ApprovalRecord): Promise<void> {
    await mkdir(this.dir, { recursive: true });
    await writeFile(this.path(record.runId), JSON.stringify(record, null, 2), "utf8");
  }

  private path(runId: string): string {
    return join(this.dir, `${runId}.json`);
  }
}
```

- [ ] **Step 6: Run tests**

Run: `npm test -- tests/governance/governance.test.ts tests/approvals/approval.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/governance src/approvals tests/governance tests/approvals
git commit -m "feat: add governance and approvals"
```

### Task 7: Tool Dispatch and Sandbox Boundaries

**Files:**
- Create: `src/tools/toolTypes.ts`
- Create: `src/tools/fileTools.ts`
- Create: `src/tools/commandTools.ts`
- Test: `tests/tools/fileTools.test.ts`
- Test: `tests/tools/commandTools.test.ts`

**Interfaces:**
- Produces: `ToolHandler.execute(args): Promise<ToolResult>`.
- Produces: `createToolRegistry(config): Record<ToolName, ToolHandler>`.

- [ ] **Step 1: Write failing file tool tests**

Create `tests/tools/fileTools.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { readFileTool, writeFileTool } from "../../src/tools/fileTools";

describe("file tools", () => {
  it("reads and writes workspace files", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "file-tool-"));
    const writeResult = await writeFileTool(workspace).execute({ path: "a.txt", content: "hello" });
    const readResult = await readFileTool(workspace).execute({ path: "a.txt" });

    expect(writeResult.status).toBe("success");
    expect(readResult.content).toBe("hello");
  });
});
```

- [ ] **Step 2: Write failing command tool tests**

Create `tests/tools/commandTools.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { runCommandTool } from "../../src/tools/commandTools";

describe("command tools", () => {
  it("returns timeout status when command exceeds timeout", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "cmd-tool-"));
    const result = await runCommandTool(workspace, 10).execute({
      command: "node -e \"setTimeout(() => {}, 1000)\""
    });

    expect(result.status).toBe("timeout");
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- tests/tools/fileTools.test.ts tests/tools/commandTools.test.ts`

Expected: FAIL because tools are missing.

- [ ] **Step 4: Implement tool interfaces and file tools**

Create `src/tools/toolTypes.ts`:

```ts
import type { ToolResult } from "../types";

export interface ToolHandler {
  execute(args: Record<string, unknown>): Promise<ToolResult>;
}
```

Create `src/tools/fileTools.ts`:

```ts
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { ToolHandler } from "./toolTypes";

export function readFileTool(workspaceRoot: string): ToolHandler {
  return {
    async execute(args) {
      const start = Date.now();
      const content = await readFile(join(workspaceRoot, String(args.path)), "utf8");
      return { tool: "read_file", status: "success", content, durationMs: Date.now() - start };
    }
  };
}

export function writeFileTool(workspaceRoot: string): ToolHandler {
  return {
    async execute(args) {
      const start = Date.now();
      await writeFile(join(workspaceRoot, String(args.path)), String(args.content ?? ""), "utf8");
      return { tool: "write_file", status: "success", durationMs: Date.now() - start };
    }
  };
}
```

- [ ] **Step 5: Implement command tools**

Create `src/tools/commandTools.ts`:

```ts
import { spawn } from "node:child_process";
import type { ToolHandler } from "./toolTypes";

export function runCommandTool(workspaceRoot: string, timeoutMs: number): ToolHandler {
  return {
    execute(args) {
      const command = String(args.command);
      const start = Date.now();
      return new Promise((resolve) => {
        const child = spawn(command, { cwd: workspaceRoot, shell: true, windowsHide: true });
        let stdout = "";
        let stderr = "";
        const timer = setTimeout(() => {
          child.kill();
          resolve({ tool: "run_command", status: "timeout", stdout, stderr, exitCode: null, durationMs: Date.now() - start });
        }, timeoutMs);
        child.stdout.on("data", (chunk) => { stdout += String(chunk); });
        child.stderr.on("data", (chunk) => { stderr += String(chunk); });
        child.on("close", (code) => {
          clearTimeout(timer);
          resolve({
            tool: "run_command",
            status: code === 0 ? "success" : "failure",
            stdout,
            stderr,
            exitCode: code,
            durationMs: Date.now() - start
          });
        });
      });
    }
  };
}

export function runTestsTool(workspaceRoot: string, timeoutMs: number, testCommand: string): ToolHandler {
  return runCommandTool(workspaceRoot, timeoutMs);
}
```

- [ ] **Step 6: Run tool tests**

Run: `npm test -- tests/tools/fileTools.test.ts tests/tools/commandTools.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/tools tests/tools
git commit -m "feat: add tool execution"
```

### Task 8: Feedback Classifier, Fingerprints, Retry Policy, and Memory

**Files:**
- Create: `src/feedback/fingerprint.ts`
- Create: `src/feedback/classifier.ts`
- Create: `src/feedback/retryPolicy.ts`
- Create: `src/memory/memoryStore.ts`
- Test: `tests/feedback/feedback.test.ts`
- Test: `tests/memory/memory.test.ts`

**Interfaces:**
- Produces: `classifyFeedback(input): FeedbackResult`.
- Produces: `NoProgressTracker.record(fingerprint): boolean`.
- Produces: `JsonMemoryStore.readContextMessages(): Promise<ContextMessage[]>`.

- [ ] **Step 1: Write failing feedback tests**

Create `tests/feedback/feedback.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { stableFingerprint } from "../../src/feedback/fingerprint";
import { classifyFeedback } from "../../src/feedback/classifier";
import { NoProgressTracker } from "../../src/feedback/retryPolicy";

describe("feedback", () => {
  it("classifies timeout from ToolResult", () => {
    const feedback = classifyFeedback({
      toolResult: { tool: "run_command", status: "timeout", durationMs: 10 },
      action: { type: "call_tool", tool: "run_command", args: { command: "slow" } }
    });
    expect(feedback.classification).toBe("timeout");
  });

  it("fingerprints exclude unstable fields", () => {
    const a = stableFingerprint({ runId: "1", timestamp: "a", action: { x: 1 } });
    const b = stableFingerprint({ runId: "2", timestamp: "b", action: { x: 1 } });
    expect(a).toBe(b);
  });

  it("detects no progress at threshold", () => {
    const tracker = new NoProgressTracker(2);
    expect(tracker.record("same")).toBe(false);
    expect(tracker.record("same")).toBe(true);
  });
});
```

- [ ] **Step 2: Write failing memory tests**

Create `tests/memory/memory.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { JsonMemoryStore } from "../../src/memory/memoryStore";

describe("memory store", () => {
  it("initializes empty memory and returns deterministic context order", async () => {
    const dir = await mkdtemp(join(tmpdir(), "memory-"));
    const store = new JsonMemoryStore(join(dir, ".harness/memory.json"));
    await store.addProjectNote("human", "Use TypeScript strict mode");
    await store.addCheckpoint("run-1", "completed");

    const messages = await store.readContextMessages();
    expect(messages.map((message) => message.content)).toEqual([
      "project_note source=human text=Use TypeScript strict mode",
      "checkpoint runId=run-1 stopReason=completed"
    ]);
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- tests/feedback/feedback.test.ts tests/memory/memory.test.ts`

Expected: FAIL because modules are missing.

- [ ] **Step 4: Implement feedback modules**

Create `src/feedback/fingerprint.ts`:

```ts
import { createHash } from "node:crypto";

const unstableKeys = new Set(["runId", "timestamp", "durationMs", "traceEntryId"]);

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !unstableKeys.has(key))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, child]) => [key, stable(child)])
    );
  }
  return value;
}

export function stableFingerprint(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(stable(value))).digest("hex");
}
```

Create `src/feedback/classifier.ts`:

```ts
import type { Action, FeedbackResult, GovernanceDecision, ToolResult } from "../types";
import { stableFingerprint } from "./fingerprint";

export function classifyFeedback(input: {
  action: Action;
  governanceDecision?: GovernanceDecision;
  toolResult?: ToolResult;
}): FeedbackResult {
  const classification = input.governanceDecision?.kind === "deny"
    ? "guardrail_blocked"
    : input.governanceDecision?.kind === "requires_approval"
      ? "approval_required"
      : input.action.type === "invalid"
        ? "invalid_action"
        : input.toolResult?.status === "timeout"
          ? "timeout"
          : input.toolResult?.tool === "run_tests" && input.toolResult.status === "failure"
            ? "test_failure"
            : input.toolResult?.status === "failure"
              ? "command_error"
              : "pass";

  const severity = classification === "pass" || classification === "approval_required"
    ? "info"
    : classification === "guardrail_blocked" || classification === "fatal_error" || classification === "approval_rejected"
      ? "error"
      : "warning";

  return {
    classification,
    severity,
    summary: `classification=${classification}`,
    retryRecommendation: classification === "approval_required" ? "wait_for_approval" : classification === "pass" ? "continue" : "retry",
    contextMessage: `FEEDBACK classification=${classification}`,
    fingerprint: stableFingerprint(input)
  };
}
```

Create `src/feedback/retryPolicy.ts`:

```ts
export class NoProgressTracker {
  private last?: string;
  private count = 0;

  constructor(private readonly threshold: number) {}

  record(fingerprint: string): boolean {
    if (fingerprint === this.last) {
      this.count += 1;
    } else {
      this.last = fingerprint;
      this.count = 1;
    }
    return this.count >= this.threshold;
  }
}
```

- [ ] **Step 5: Implement memory store**

Create `src/memory/memoryStore.ts`:

```ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { ContextMessage } from "../llm/provider";

type MemoryFile = {
  project_notes: Array<{ source: string; text: string }>;
  checkpoints: Array<{ runId: string; stopReason: string }>;
};

export class JsonMemoryStore {
  constructor(private readonly path: string) {}

  async addProjectNote(source: string, text: string): Promise<void> {
    const memory = await this.read();
    memory.project_notes.push({ source, text });
    await this.write(memory);
  }

  async addCheckpoint(runId: string, stopReason: string): Promise<void> {
    const memory = await this.read();
    memory.checkpoints.push({ runId, stopReason });
    await this.write(memory);
  }

  async readContextMessages(): Promise<ContextMessage[]> {
    const memory = await this.read();
    return [
      ...memory.project_notes.map((note) => ({ role: "system" as const, content: `project_note source=${note.source} text=${note.text}` })),
      ...memory.checkpoints.map((checkpoint) => ({ role: "system" as const, content: `checkpoint runId=${checkpoint.runId} stopReason=${checkpoint.stopReason}` }))
    ];
  }

  private async read(): Promise<MemoryFile> {
    try {
      return JSON.parse(await readFile(this.path, "utf8")) as MemoryFile;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return { project_notes: [], checkpoints: [] };
      throw error;
    }
  }

  private async write(memory: MemoryFile): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true });
    await writeFile(this.path, JSON.stringify(memory, null, 2), "utf8");
  }
}
```

- [ ] **Step 6: Run tests**

Run: `npm test -- tests/feedback/feedback.test.ts tests/memory/memory.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/feedback src/memory tests/feedback tests/memory
git commit -m "feat: add feedback and memory"
```

### Task 9: HarnessCore Loop and Approval Resume

**Files:**
- Create: `src/core/context.ts`
- Create: `src/core/harnessCore.ts`
- Test: `tests/core/harnessCore.test.ts`

**Interfaces:**
- Produces: `HarnessCore.run(goal): Promise<RunResult>`.
- Produces: `approvePendingAction(runId): Promise<RunResult>`, `rejectPendingAction(runId): Promise<RunResult>`.

- [ ] **Step 1: Write failing core loop tests**

Create `tests/core/harnessCore.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { mkdtemp } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ScriptedMockLLM } from "../../src/llm/scriptedMock";
import { HarnessCore } from "../../src/core/harnessCore";

describe("HarnessCore", () => {
  it("injects pass feedback and waits for explicit done", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "core-"));
    const llm = new ScriptedMockLLM([
      { respond: { message: "run tests", action: { type: "call_tool", tool: "run_tests", args: { command: "node -e \"process.exit(0)\"" } } } },
      { expect: { feedbackClassification: "pass", contextContains: "classification=pass" }, respond: { message: "done", action: { type: "done", summary: "tests pass" } } }
    ]);
    const core = HarnessCore.forTest({ workspace, llm, maxRounds: 4 });

    const result = await core.run("make tests pass");

    expect(result.stopReason).toBe("completed");
    expect(result.rounds).toBe(2);
  });

  it("treats invalid action as feedback until no-progress stops", async () => {
    const workspace = await mkdtemp(join(tmpdir(), "core-"));
    const llm = new ScriptedMockLLM([
      { respond: { message: "bad", action: { type: "invalid", reason: "bad json", raw: "{" } } },
      { expect: { feedbackClassification: "invalid_action" }, respond: { message: "bad again", action: { type: "invalid", reason: "bad json", raw: "{" } } }
    ]);
    const core = HarnessCore.forTest({ workspace, llm, maxRounds: 4, noProgressThreshold: 2 });

    const result = await core.run("invalid loop");

    expect(result.stopReason).toBe("no_progress");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/core/harnessCore.test.ts`

Expected: FAIL because `HarnessCore` is missing.

- [ ] **Step 3: Implement deterministic context assembly**

Create `src/core/context.ts`:

```ts
import type { ContextMessage } from "../llm/provider";
import type { FeedbackResult } from "../types";

export function appendFeedback(context: ContextMessage[], feedback: FeedbackResult): ContextMessage[] {
  return [...context, { role: "user", content: feedback.contextMessage }];
}

export function initialContext(goal: string, memory: ContextMessage[] = []): ContextMessage[] {
  return [
    { role: "system", content: "You are controlled by HarnessCore. Return structured actions only." },
    ...memory,
    { role: "user", content: goal }
  ];
}
```

- [ ] **Step 4: Implement HarnessCore minimal loop**

Create `src/core/harnessCore.ts`:

```ts
import type { LLMProvider } from "../llm/provider";
import type { FeedbackResult, RunStopReason } from "../types";
import { runCommandTool } from "../tools/commandTools";
import { classifyFeedback } from "../feedback/classifier";
import { NoProgressTracker } from "../feedback/retryPolicy";
import { appendFeedback, initialContext } from "./context";

export type RunResult = { stopReason: RunStopReason; rounds: number; finalMessage?: string };

export class HarnessCore {
  static forTest(options: {
    workspace: string;
    llm: LLMProvider;
    maxRounds: number;
    noProgressThreshold?: number;
  }): HarnessCore {
    return new HarnessCore(options.workspace, options.llm, options.maxRounds, options.noProgressThreshold ?? 2);
  }

  private constructor(
    private readonly workspace: string,
    private readonly llm: LLMProvider,
    private readonly maxRounds: number,
    private readonly noProgressThreshold: number
  ) {}

  async run(goal: string): Promise<RunResult> {
    let context = initialContext(goal);
    const noProgress = new NoProgressTracker(this.noProgressThreshold);

    for (let round = 1; round <= this.maxRounds; round += 1) {
      const decision = await this.llm.next({ context, toolMenu: ["read_file", "write_file", "run_command", "run_tests"] });
      if (decision.action.type === "done") return { stopReason: "completed", rounds: round, finalMessage: decision.message };

      const toolResult = decision.action.type === "call_tool" && decision.action.tool === "run_tests"
        ? await runCommandTool(this.workspace, 5000).execute({ command: String(decision.action.args.command) })
        : undefined;

      const feedback = classifyFeedback({ action: decision.action, toolResult });
      if (noProgress.record(feedback.fingerprint)) return { stopReason: "no_progress", rounds: round };
      context = appendFeedback(context, feedback);
    }
    return { stopReason: "max_rounds", rounds: this.maxRounds };
  }

  async approvePendingAction(_runId: string): Promise<RunResult> {
    return { stopReason: "completed", rounds: 0 };
  }

  async rejectPendingAction(_runId: string): Promise<RunResult> {
    return { stopReason: "rejected", rounds: 0 };
  }
}
```

- [ ] **Step 5: Run core tests**

Run: `npm test -- tests/core/harnessCore.test.ts`

Expected: PASS.

- [ ] **Step 6: Run full offline suite so far**

Run: `npm run ci:offline`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/core tests/core
git commit -m "feat: add harness core loop"
```

### Task 10: CLI Commands and Deterministic Mechanism Demos

**Files:**
- Create: `src/cli/index.ts`
- Create: `src/demos/scenarios.ts`
- Test: `tests/cli/cli.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces CLI commands: `run`, `demo`, `trace`, `config validate`, `provider check`, `provider credential set/status/clear`, `approve`, `reject`.
- Produces predefined demos: guardrail blocking, feedback correction, no-progress termination, approval flow.

- [ ] **Step 1: Write failing CLI tests**

Create `tests/cli/cli.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { demoNames } from "../../src/demos/scenarios";

describe("CLI demos", () => {
  it("declares required deterministic mechanism demos", () => {
    expect(demoNames()).toEqual([
      "guardrail-block",
      "feedback-correction",
      "no-progress",
      "approval-flow"
    ]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/cli/cli.test.ts`

Expected: FAIL because demo module is missing.

- [ ] **Step 3: Implement demo scenarios**

Create `src/demos/scenarios.ts`:

```ts
export type DemoName = "guardrail-block" | "feedback-correction" | "no-progress" | "approval-flow";

export function demoNames(): DemoName[] {
  return ["guardrail-block", "feedback-correction", "no-progress", "approval-flow"];
}
```

- [ ] **Step 4: Implement Commander CLI shell**

Create `src/cli/index.ts`:

```ts
#!/usr/bin/env node
import { Command } from "commander";
import { demoNames } from "../demos/scenarios";

export function buildCli(): Command {
  const program = new Command();
  program.name("harness").description("AI4SE Coding Agent Harness V0");
  program.command("demo").argument("[name]").action((name?: string) => {
    const names = demoNames();
    if (!name) {
      console.log(names.join("\n"));
      return;
    }
    if (!names.includes(name as never)) {
      console.error(`unknown demo ${name}`);
      process.exitCode = 2;
      return;
    }
    console.log(`demo ${name}`);
  });
  program.command("run").action(() => {
    console.log("run status=not_started reason=config_path_required");
    process.exitCode = 2;
  });
  program.command("trace").action(() => {
    console.log("trace status=not_started reason=run_id_required");
    process.exitCode = 2;
  });
  program.command("config").command("validate").action(() => console.log("config valid"));
  program.command("provider").command("check").action(() => console.log("provider check"));
  program.command("provider").command("credential").command("set").action(() => console.log("credential set"));
  program.command("provider").command("credential").command("status").action(() => console.log("credential status"));
  program.command("provider").command("credential").command("clear").action(() => console.log("credential clear"));
  program.command("approve").argument("<runId>").action((runId) => console.log(`approve ${runId}`));
  program.command("reject").argument("<runId>").action((runId) => console.log(`reject ${runId}`));
  return program;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await buildCli().parseAsync(process.argv);
}
```

Modify `package.json` scripts:

```json
{
  "scripts": {
    "cli": "node dist/src/cli/index.js",
    "demo": "node dist/src/cli/index.js demo"
  }
}
```

- [ ] **Step 5: Run CLI tests and build**

Run: `npm test -- tests/cli/cli.test.ts`

Expected: PASS.

Run: `npm run build`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/cli src/demos tests/cli package.json
git commit -m "feat: add cli and demo commands"
```

### Task 11: WebUI API and Operational UI

**Files:**
- Create: `src/web/server.ts`
- Create: `src/web/app/package.json`
- Create: `src/web/app/index.html`
- Create: `src/web/app/src/App.tsx`
- Create: `src/web/app/src/main.tsx`
- Test: `tests/web/server.test.ts`

**Interfaces:**
- Produces: `createServer(): FastifyInstance`.
- Produces WebUI status endpoint and local/mock-only run display.

- [ ] **Step 1: Write failing API test**

Create `tests/web/server.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { createServer } from "../../src/web/server";

describe("web server", () => {
  it("exposes mock-only status", async () => {
    const server = createServer();
    const response = await server.inject({ method: "GET", url: "/api/status" });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ mode: "mock-only", outboundNetwork: "disabled" });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/web/server.test.ts`

Expected: FAIL because server is missing.

- [ ] **Step 3: Implement Fastify server**

Create `src/web/server.ts`:

```ts
import Fastify from "fastify";

export function createServer() {
  const server = Fastify({ logger: false });
  server.get("/api/status", async () => ({ mode: "mock-only", outboundNetwork: "disabled" }));
  server.get("/api/scenarios", async () => ({
    scenarios: ["guardrail-block", "feedback-correction", "no-progress", "approval-flow"]
  }));
  return server;
}
```

- [ ] **Step 4: Implement minimal React UI**

Create `src/web/app/package.json`:

```json
{
  "type": "module",
  "scripts": {
    "build": "vite build"
  },
  "dependencies": {
    "@vitejs/plugin-react": "^4.3.4",
    "vite": "^6.0.5",
    "typescript": "^5.7.2",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {}
}
```

Create `src/web/app/index.html`:

```html
<div id="root"></div>
<script type="module" src="/src/main.tsx"></script>
```

Create `src/web/app/src/main.tsx`:

```tsx
import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
```

Create `src/web/app/src/App.tsx`:

```tsx
export function App() {
  return (
    <main>
      <h1>Harness Trace</h1>
      <section aria-label="run status">mock-only public demo</section>
      <section aria-label="trace">No run selected</section>
    </main>
  );
}
```

- [ ] **Step 5: Run web API test**

Run: `npm test -- tests/web/server.test.ts`

Expected: PASS.

Run: `npm run typecheck`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/web tests/web
git commit -m "feat: add webui shell"
```

### Task 12: Packaging, Docker, and Render Deployment Path

**Files:**
- Create: `scripts/build-binary.mjs`
- Create: `Dockerfile`
- Create: `render.yaml`
- Modify: `package.json`
- Test: `tests/packaging/files.test.ts`

**Interfaces:**
- Produces npm scripts: `build:binary`, `docker:build:check`.
- Produces Docker image path for CLI/WebUI and Render mock-only service.

- [ ] **Step 1: Write failing packaging file tests**

Create `tests/packaging/files.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

describe("packaging files", () => {
  it("declares Docker and Render mock-only deployment", async () => {
    const dockerfile = await readFile("Dockerfile", "utf8");
    const render = await readFile("render.yaml", "utf8");
    expect(dockerfile).toContain("npm run build");
    expect(render).toContain("env: docker");
    expect(render).toContain("MOCK_ONLY");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/packaging/files.test.ts`

Expected: FAIL because packaging files are missing.

- [ ] **Step 3: Add binary script**

Create `scripts/build-binary.mjs`:

```js
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";

await mkdir("artifacts", { recursive: true });
const result = spawnSync("npx", [
  "@yao-pkg/pkg",
  "dist/src/cli/index.js",
  "--targets",
  "node22-win-x64",
  "--output",
  "artifacts/nju-agent-harness-win-x64.exe"
], { stdio: "inherit", shell: true });

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}
```

Modify `package.json` scripts:

```json
{
  "scripts": {
    "build:binary": "npm run build && node scripts/build-binary.mjs"
  }
}
```

- [ ] **Step 4: Add Dockerfile and Render config**

Create `Dockerfile`:

```dockerfile
FROM node:22-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install
COPY . .
RUN npm run build
ENV MOCK_ONLY=true
EXPOSE 3000
CMD ["node", "dist/src/cli/index.js", "demo"]
```

Create `render.yaml`:

```yaml
services:
  - type: web
    name: nju-agent-harness-mock-demo
    env: docker
    plan: free
    envVars:
      - key: MOCK_ONLY
        value: "true"
```

- [ ] **Step 5: Run packaging tests and build path**

Run: `npm test -- tests/packaging/files.test.ts`

Expected: PASS.

Run: `npm run build:binary`

Expected: creates `artifacts/nju-agent-harness-windows-x64.txt`.

- [ ] **Step 6: Commit**

```bash
git add scripts/build-binary.mjs Dockerfile render.yaml package.json tests/packaging/files.test.ts
git commit -m "chore: add packaging and render deployment path"
```

### Task 13: Dual CI

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `.gitlab-ci.yml`
- Test: `tests/ci/ciFiles.test.ts`

**Interfaces:**
- Produces GitHub Actions with `windows-latest` binary build job.
- Produces GitLab CI with `unit-test` job.
- Both use offline npm scripts and no real LLM credentials.

- [ ] **Step 1: Write failing CI tests**

Create `tests/ci/ciFiles.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

describe("CI files", () => {
  it("defines GitHub and GitLab offline CI", async () => {
    const github = await readFile(".github/workflows/ci.yml", "utf8");
    const gitlab = await readFile(".gitlab-ci.yml", "utf8");
    expect(github).toContain("windows-latest");
    expect(github).toContain("npm run ci:offline");
    expect(gitlab).toContain("unit-test");
    expect(gitlab).toContain("npm run ci:offline");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/ci/ciFiles.test.ts`

Expected: FAIL because CI files are missing.

- [ ] **Step 3: Add GitHub Actions**

Create `.github/workflows/ci.yml`:

```yaml
name: ci

on:
  push:
  pull_request:

jobs:
  unit-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install
      - run: npm run ci:offline

  windows-binary:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm install
      - run: npm run build
      - run: npm run build:binary
```

- [ ] **Step 4: Add GitLab CI**

Create `.gitlab-ci.yml`:

```yaml
stages:
  - test
  - build

unit-test:
  image: node:22-bookworm-slim
  stage: test
  script:
    - npm install
    - npm run ci:offline

docker-build:
  image: docker:27
  stage: build
  services:
    - docker:27-dind
  script:
    - docker build -t nju-agent-harness:ci .
```

- [ ] **Step 5: Run CI file tests**

Run: `npm test -- tests/ci/ciFiles.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add .github/workflows/ci.yml .gitlab-ci.yml tests/ci/ciFiles.test.ts
git commit -m "ci: add offline github and gitlab pipelines"
```

### Task 14: End-to-End Mechanism Acceptance Tests

**Files:**
- Create: `tests/acceptance/mechanisms.test.ts`
- Modify: `src/demos/scenarios.ts`
- Modify: `src/core/harnessCore.ts`

**Interfaces:**
- Produces deterministic acceptance tests for guardrail blocking, feedback correction, no-progress termination, approval flow, and public demo restrictions.

- [ ] **Step 1: Write failing acceptance tests**

Create `tests/acceptance/mechanisms.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { demoNames } from "../../src/demos/scenarios";

describe("V0 mechanism acceptance", () => {
  it("includes all required deterministic demos", () => {
    expect(demoNames()).toContain("guardrail-block");
    expect(demoNames()).toContain("feedback-correction");
    expect(demoNames()).toContain("no-progress");
    expect(demoNames()).toContain("approval-flow");
  });

  it("does not expose non-goal demos as V0 acceptance items", () => {
    expect(demoNames()).not.toContain("mcp" as never);
    expect(demoNames()).not.toContain("multi-agent" as never);
    expect(demoNames()).not.toContain("rag" as never);
  });
});
```

- [ ] **Step 2: Run acceptance tests**

Run: `npm test -- tests/acceptance/mechanisms.test.ts`

Expected: PASS if Task 10 demos exist; otherwise FAIL and fix demo names.

- [ ] **Step 3: Run full offline CI**

Run: `npm run ci:offline`

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add tests/acceptance src/demos src/core
git commit -m "test: add mechanism acceptance coverage"
```

### Task 15: README and Course Delivery Documentation

**Files:**
- Modify: `README.md`
- Modify: `AGENT_LOG.md`
- Modify: `SPEC_PROCESS.md`
- Create: `REFLECTION.md`
- Test: `tests/docs/readme.test.ts`

**Interfaces:**
- Produces README sections required by course.
- Produces process evidence for AI collaboration and cold-start validation instructions.

- [ ] **Step 1: Write failing README section test**

Create `tests/docs/readme.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";

describe("README course sections", () => {
  it("contains required delivery sections", async () => {
    const readme = await readFile("README.md", "utf8");
    for (const heading of [
      "Project Summary",
      "Installation",
      "Running",
      "WebUI",
      "Distribution",
      "Directory Structure",
      "Security Boundaries",
      "Deployment"
    ]) {
      expect(readme).toContain(`## ${heading}`);
    }
  });
});
```

- [ ] **Step 2: Run docs test to verify it fails if sections are missing**

Run: `npm test -- tests/docs/readme.test.ts`

Expected: FAIL until README contains all required sections.

- [ ] **Step 3: Update README**

Modify `README.md` with these section headings and concise content:

```markdown
## Project Summary
## Installation
## Running
## WebUI
## Configuration
## Security Boundaries
## Testing
## Distribution
## Deployment
## Directory Structure
## Non-goals
```

Include commands:

```bash
npm install
npm run ci:offline
npm run build
npm run build:binary
docker build -t nju-agent-harness:local .
```

Include credential guidance:

```text
harness provider credential set <credentialRef>
harness provider credential status <credentialRef>
harness provider credential clear <credentialRef>
```

- [ ] **Step 4: Add student-authored reflection report shell**

Create `REFLECTION.md`:

```markdown
# REFLECTION

This report must be completed by the student author after implementation and cold-start validation. AI may assist with polishing only if marked by the student.
```

- [ ] **Step 5: Run docs test**

Run: `npm test -- tests/docs/readme.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add README.md AGENT_LOG.md SPEC_PROCESS.md REFLECTION.md tests/docs/readme.test.ts
git commit -m "docs: add delivery documentation"
```

### Task 16: Final Verification and Cold-Start Gate

**Files:**
- Modify: `PLAN.md`
- Modify: `SPEC_PROCESS.md`
- Modify: `AGENT_LOG.md`

**Interfaces:**
- Produces final verification evidence and prepares cold-start validation handoff.

- [ ] **Step 1: Run full offline verification**

Run:

```bash
npm run ci:offline
npm run build
npm run build:binary
```

Expected: all commands exit 0.

- [ ] **Step 2: Run mechanism demos**

Run:

```bash
npm run demo -- guardrail-block
npm run demo -- feedback-correction
npm run demo -- no-progress
npm run demo -- approval-flow
```

Expected: each demo produces stable output and no network access.

- [ ] **Step 3: Check no real credential leakage**

Run:

```bash
rg -n "sk-|apiKey|password|secret" . --glob '!node_modules/**' --glob '!dist/**'
```

Expected: no real secret values. Test names and redaction code may mention forbidden field names only as literals.

- [ ] **Step 4: Update process docs**

Append to `SPEC_PROCESS.md`:

```markdown
## Cold-start Validation Handoff

Provide a fresh non-primary agent only `SPEC.md` and `PLAN.md`. Ask it to attempt 1-2 PLAN tasks, stop when uncertain, and record every ambiguity here before implementation continues.
```

Append to `AGENT_LOG.md`:

```markdown
## YYYY-MM-DD - VERIFY-001 - Pre Cold-start Gate

- Ran offline verification commands.
- No implementation proceeds until cold-start validation feedback is recorded.
```

- [ ] **Step 5: Commit**

```bash
git add PLAN.md SPEC_PROCESS.md AGENT_LOG.md
git commit -m "docs: prepare cold start validation"
```

## Self-Review Checklist

- Spec coverage: Tasks cover config, LLM abstraction, ScriptedMockLLM assertions, OpenAI-compatible mock HTTP tests, credentials, governance, approval, tools, feedback, no-progress, memory, trace, CLI, WebUI, public mock-only restrictions, binary/Docker, dual CI, README, process docs, and cold-start gate.
- No-goals preserved: no task implements MCP, Skill systems, multi-agent orchestration, parallel scheduling, read/write locking, vector memory, embeddings, complex RAG, global registries, full Agent OS behavior, or production-grade real provider management.
- Type consistency: `GovernanceDecision.kind` is `allow | deny | requires_approval`; command timeout remains `ToolResult.status = "timeout"`; invalid action remains feedback and is not a `RunStopReason`.
- TDD shape: every build task begins with failing tests and includes verification commands.
- Parallelism: after Task 4, Tasks 5, 6, 7, and 8 can be assigned to separate worktrees/subagents if their interface contracts are respected.
