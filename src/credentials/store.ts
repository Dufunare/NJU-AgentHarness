import { EnvironmentCredentialStore, type EnvironmentCredentialStoreOptions } from "./envStore.js";

export type CredentialSource = "keychain" | "environment" | "dotenv" | "missing";

export type CredentialStatus = {
  present: boolean;
  source: CredentialSource;
};

export interface KeychainAdapter {
  get(ref: string): Promise<string | null | undefined>;
  set(ref: string, secret: string): Promise<void>;
  clear(ref: string): Promise<void>;
}

export type CredentialStoreOptions = EnvironmentCredentialStoreOptions & {
  loadKeychain?: () => Promise<KeychainAdapter>;
  warn?: (message: string) => void;
};

export class CredentialStore {
  private readonly environmentStore: EnvironmentCredentialStore;
  private readonly loadKeychain: () => Promise<KeychainAdapter>;
  private readonly warn: (message: string) => void;
  private keychain: Promise<KeychainAdapter> | undefined;
  private dotenvWarningEmitted = false;

  constructor(options: CredentialStoreOptions = {}) {
    this.environmentStore = new EnvironmentCredentialStore(options);
    this.loadKeychain = options.loadKeychain ?? loadDefaultKeychain;
    this.warn = options.warn ?? ((message) => console.warn(message));
  }

  async set(ref: string, secret: string): Promise<void> {
    await (await this.getKeychain()).set(ref, secret);
  }

  async get(ref: string): Promise<string | undefined> {
    const keychainSecret = await (await this.getKeychain()).get(ref);
    if (keychainSecret) {
      return keychainSecret;
    }

    const fallback = await this.environmentStore.get(ref);
    this.warnForDotenv(fallback.source);
    return fallback.secret;
  }

  async status(ref: string): Promise<CredentialStatus> {
    const keychainSecret = await (await this.getKeychain()).get(ref);
    if (keychainSecret) {
      return { present: true, source: "keychain" };
    }

    const fallback = await this.environmentStore.get(ref);
    this.warnForDotenv(fallback.source);
    return fallback.source === "missing"
      ? { present: false, source: "missing" }
      : { present: true, source: fallback.source };
  }

  async clear(ref: string): Promise<void> {
    await (await this.getKeychain()).clear(ref);
  }

  private getKeychain(): Promise<KeychainAdapter> {
    this.keychain ??= this.loadKeychain();
    return this.keychain;
  }

  private warnForDotenv(source: CredentialSource): void {
    if (source === "dotenv" && !this.dotenvWarningEmitted) {
      this.dotenvWarningEmitted = true;
      this.warn("Using a .env credential fallback stores plaintext secrets; prefer the OS keychain.");
    }
  }
}

export type CredentialPrompt = {
  hidden(message: string): Promise<string | undefined>;
};

export type CredentialOutput = {
  write(message: string): void;
};

export type EnsureProviderCredentialOptions = {
  provider: "scripted_mock" | "openai_compatible";
  credentialRef: string;
  store: CredentialStore;
  interactive: boolean;
  prompt: CredentialPrompt;
  output: CredentialOutput;
  setupCommand?: string;
};

export async function ensureProviderCredential(
  options: EnsureProviderCredentialOptions,
): Promise<{ required: boolean; source?: Exclude<CredentialSource, "missing"> }> {
  if (options.provider === "scripted_mock") {
    return { required: false };
  }

  const current = await options.store.status(options.credentialRef);
  if (current.source !== "missing") {
    return { required: true, source: current.source };
  }

  if (!options.interactive) {
    options.output.write(`Run: ${options.setupCommand ?? `nju-agent-harness provider credential set ${options.credentialRef}`}`);
    throw new Error("OpenAI-compatible credential is unavailable.");
  }

  const secret = await options.prompt.hidden("Enter provider credential:");
  if (!secret) {
    throw new Error("OpenAI-compatible credential is unavailable.");
  }

  await options.store.set(options.credentialRef, secret);
  return { required: true, source: "keychain" };
}

async function loadDefaultKeychain(): Promise<KeychainAdapter> {
  const { loadOsKeychainAdapter } = await import("./osKeychain.js");
  return loadOsKeychainAdapter();
}
