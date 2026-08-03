const REDACTED = "[REDACTED]";
const secretFieldPattern = /(?:api[_-]?key|token|secret|password|credential|authorization)/i;

export function redactSecrets(value: unknown, secrets: readonly string[]): unknown {
  const configuredSecrets = [...secrets].filter((secret) => secret.length > 0).sort((left, right) => right.length - left.length);
  return redact(value, configuredSecrets);
}

function redact(value: unknown, configuredSecrets: readonly string[]): unknown {
  if (typeof value === "string") {
    return configuredSecrets.reduce((result, secret) => result.replaceAll(secret, REDACTED), value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redact(item, configuredSecrets));
  }
  if (typeof value !== "object" || value === null) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, key === "raw" || secretFieldPattern.test(key) ? REDACTED : redact(child, configuredSecrets)]),
  );
}
