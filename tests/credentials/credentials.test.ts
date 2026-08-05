import { describe, expect, test, vi } from "vitest";

vi.mock("../../src/credentials/osKeychain.js", () => {
  throw new Error("native keychain adapter must stay unloaded for mock-only flows");
});

vi.mock("keytar", () => {
  throw new Error("native keychain package must stay unloaded for mock-only flows");
});

import {
  CredentialStore,
  ensureProviderCredential,
  type KeychainAdapter,
} from "../../src/credentials/store.js";

const testSecret = "test-credential-value";

function createKeychainDouble(initial: Record<string, string> = {}): KeychainAdapter {
  const values = new Map(Object.entries(initial));
  return {
    get: async (ref) => values.get(ref),
    set: async (ref, secret) => {
      values.set(ref, secret);
    },
    clear: async (ref) => {
      values.delete(ref);
    },
  };
}

describe("CredentialStore", () => {
  test("stores, reports, retrieves, and clears a credential through the keychain contract", async () => {
    const store = new CredentialStore({ loadKeychain: async () => createKeychainDouble() });

    await store.set("OPENAI_API_KEY", testSecret);

    await expect(store.status("OPENAI_API_KEY")).resolves.toEqual({ present: true });
    await expect(store.get("OPENAI_API_KEY")).resolves.toBe(testSecret);
    await store.clear("OPENAI_API_KEY");
    await expect(store.status("OPENAI_API_KEY")).resolves.toEqual({ present: false });
  });

  test("does not import or initialize native keychain modules for default mock-only provider flow", async () => {
    const store = new CredentialStore();

    await expect(
      ensureProviderCredential({
        provider: "scripted_mock",
        credentialRef: "OPENAI_API_KEY",
        store,
        interactive: false,
        output: { write: () => undefined },
        prompt: { hidden: async () => testSecret },
      }),
    ).resolves.toEqual({ required: false });

  });

  test("falls back to a matching environment variable without exposing its value in status", async () => {
    const store = new CredentialStore({
      environment: { OPENAI_API_KEY: testSecret },
      loadKeychain: async () => createKeychainDouble(),
    });

    await expect(store.get("OPENAI_API_KEY")).resolves.toBe(testSecret);
    await expect(store.status("OPENAI_API_KEY")).resolves.toEqual({ present: true });
  });

  test("uses a .env fallback with a plaintext-risk warning and present-only status", async () => {
    const warnings: string[] = [];
    const store = new CredentialStore({
      environment: {},
      dotenvLoader: async () => "OPENAI_API_KEY=test-credential-value\n",
      warn: (message) => warnings.push(message),
      loadKeychain: async () => createKeychainDouble(),
    });

    await expect(store.get("OPENAI_API_KEY")).resolves.toBe(testSecret);
    await expect(store.status("OPENAI_API_KEY")).resolves.toEqual({ present: true });
    expect(warnings).toEqual([expect.stringMatching(/\.env.*plaintext/i)]);
    expect(JSON.stringify(warnings)).not.toContain(testSecret);
  });

  test("falls back to the environment when the keychain loader fails", async () => {
    const store = new CredentialStore({
      environment: { OPENAI_API_KEY: testSecret },
      loadKeychain: async () => Promise.reject(new Error("keychain unavailable")),
    });

    await expect(store.get("OPENAI_API_KEY")).resolves.toBe(testSecret);
    await expect(store.status("OPENAI_API_KEY")).resolves.toEqual({ present: true });
  });

  test("falls back to .env when a keychain read fails", async () => {
    const store = new CredentialStore({
      environment: {},
      dotenvLoader: async () => "OPENAI_API_KEY=test-credential-value\n",
      loadKeychain: async () => ({
        ...createKeychainDouble(),
        get: async () => Promise.reject(new Error("keychain unavailable")),
      }),
    });

    await expect(store.get("OPENAI_API_KEY")).resolves.toBe(testSecret);
    await expect(store.status("OPENAI_API_KEY")).resolves.toEqual({ present: true });
  });
});

describe("ensureProviderCredential", () => {
  test("prompts with hidden input and stores a missing interactive provider credential", async () => {
    const keychain = createKeychainDouble();
    const store = new CredentialStore({ loadKeychain: async () => keychain });
    const prompts: string[] = [];

    await expect(
      ensureProviderCredential({
        provider: "openai_compatible",
        credentialRef: "OPENAI_API_KEY",
        store,
        interactive: true,
        output: { write: () => undefined },
        prompt: {
          hidden: async (message) => {
            prompts.push(message);
            return testSecret;
          },
        },
      }),
    ).resolves.toEqual({ required: true });

    expect(prompts).toHaveLength(1);
    await expect(keychain.get("OPENAI_API_KEY")).resolves.toBe(testSecret);
  });

  test("fails non-interactive setup before a provider call without echoing a credential", async () => {
    const messages: string[] = [];
    const store = new CredentialStore({ loadKeychain: async () => createKeychainDouble() });

    await expect(
      ensureProviderCredential({
        provider: "openai_compatible",
        credentialRef: "OPENAI_API_KEY",
        store,
        interactive: false,
        output: { write: (message) => messages.push(message) },
        prompt: { hidden: async () => testSecret },
        setupCommand: "nju-agent-harness provider credential set OPENAI_API_KEY",
      }),
    ).rejects.toThrow(/credential is unavailable/i);

    expect(messages).toEqual(["Run: nju-agent-harness provider credential set OPENAI_API_KEY"]);
    expect(JSON.stringify(messages)).not.toContain(testSecret);
  });
});
