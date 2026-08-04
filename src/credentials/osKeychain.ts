import type { KeychainAdapter } from "./store.js";

const serviceName = "nju-agent-harness";

export async function loadOsKeychainAdapter(): Promise<KeychainAdapter> {
  const keytar = await import("keytar");

  return {
    get: (ref) => keytar.getPassword(serviceName, ref),
    set: (ref, secret) => keytar.setPassword(serviceName, ref, secret),
    clear: async (ref) => {
      await keytar.deletePassword(serviceName, ref);
    },
  };
}
