import { readFile } from "node:fs/promises";
import path from "node:path";
import { parse } from "dotenv";

export type EnvironmentCredentialSource = "environment" | "dotenv" | "missing";

export type EnvironmentCredential = {
  source: EnvironmentCredentialSource;
  secret?: string;
};

export type EnvironmentCredentialStoreOptions = {
  environment?: Record<string, string | undefined>;
  dotenvLoader?: () => Promise<string | undefined>;
};

export class EnvironmentCredentialStore {
  private readonly environment: Record<string, string | undefined>;
  private readonly dotenvLoader: () => Promise<string | undefined>;
  private dotenvValues: Record<string, string> | undefined;

  constructor(options: EnvironmentCredentialStoreOptions = {}) {
    this.environment = options.environment ?? process.env;
    this.dotenvLoader = options.dotenvLoader ?? loadDefaultDotenv;
  }

  async get(ref: string): Promise<EnvironmentCredential> {
    const environmentSecret = this.environment[ref];
    if (environmentSecret) {
      return { source: "environment", secret: environmentSecret };
    }

    const dotenvSecret = (await this.loadDotenv())[ref];
    return dotenvSecret ? { source: "dotenv", secret: dotenvSecret } : { source: "missing" };
  }

  private async loadDotenv(): Promise<Record<string, string>> {
    if (!this.dotenvValues) {
      this.dotenvValues = parse((await this.dotenvLoader()) ?? "");
    }
    return this.dotenvValues;
  }
}

async function loadDefaultDotenv(): Promise<string | undefined> {
  try {
    return await readFile(path.resolve(".env"), "utf8");
  } catch (error: unknown) {
    if (isMissingFileError(error)) {
      return undefined;
    }
    throw error;
  }
}

function isMissingFileError(error: unknown): error is NodeJS.ErrnoException {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
