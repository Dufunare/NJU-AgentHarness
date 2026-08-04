export class SecretBearingStateError extends Error {
  constructor(message = "Secret-bearing pending approval state cannot be persisted.") {
    super(message);
    this.name = "SecretBearingStateError";
  }
}

export function assertNoConfiguredSecrets(value: unknown, secrets: readonly string[]): void {
  const configuredSecrets = secrets.filter((secret) => secret.length > 0);
  if (configuredSecrets.length === 0) {
    return;
  }
  const serialized = JSON.stringify(value);
  if (serialized === undefined) {
    return;
  }
  if (configuredSecrets.some((secret) => serialized.includes(secret))) {
    throw new SecretBearingStateError();
  }
}
