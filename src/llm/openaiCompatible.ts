import type { ContextMessage, LLMProvider, LlmInput, LlmOutput } from "../types.js";

export type OpenAICompatibleRequest = {
  url: string;
  method: "POST";
  signal: AbortSignal;
  headers: Record<string, string>;
  body: {
    model: string;
    stream: false;
    messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  };
};

export type OpenAICompatibleTransport = (request: OpenAICompatibleRequest) => Promise<{ status: number; body: unknown }>;

export type OpenAICompatibleProviderOptions = {
  baseUrl: string;
  model: string;
  credentialRef: string;
  timeoutMs: number;
  credentials: Record<string, string | undefined>;
  transport: OpenAICompatibleTransport;
};

export class OpenAICompatibleProviderError extends Error {
  constructor(
    readonly code: "http" | "response" | "timeout" | "transport" | "configuration",
    message: string,
  ) {
    super(message);
    this.name = "OpenAICompatibleProviderError";
  }
}

export class OpenAICompatibleProvider implements LLMProvider {
  constructor(private readonly options: OpenAICompatibleProviderOptions) {}

  async next(input: LlmInput): Promise<LlmOutput> {
    const credential = this.options.credentials[this.options.credentialRef];
    if (!credential) {
      throw new OpenAICompatibleProviderError("configuration", "OpenAI-compatible credential is unavailable.");
    }

    const abort = new AbortController();
    let response: { status: number; body: unknown };
    try {
      response = await withTimeout(
        this.options.transport({
          url: `${this.options.baseUrl.replace(/\/+$/, "")}/chat/completions`,
          method: "POST",
          signal: abort.signal,
          headers: { "content-type": "application/json", authorization: `Bearer ${credential}` },
          body: {
            model: this.options.model,
            stream: false,
            messages: input.context.map(toOpenAIMessage),
          },
        }),
        this.options.timeoutMs,
        abort,
      );
    } catch (error) {
      if (error instanceof OpenAICompatibleProviderError && error.code === "timeout") {
        throw error;
      }
      throw new OpenAICompatibleProviderError("transport", "OpenAI-compatible transport request failed.");
    }

    if (response.status < 200 || response.status >= 300) {
      throw new OpenAICompatibleProviderError("http", "OpenAI-compatible provider returned an unsuccessful response.");
    }

    return toLlmOutput(response.body);
  }
}

function toOpenAIMessage(message: ContextMessage): { role: "system" | "user" | "assistant"; content: string } {
  if (message.role === "system" || message.role === "assistant") {
    return { role: message.role, content: message.content };
  }
  return { role: "user", content: message.content };
}

function withTimeout<T>(operation: Promise<T>, timeoutMs: number, abort: AbortController): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      abort.abort();
      reject(new OpenAICompatibleProviderError("timeout", "OpenAI-compatible request timed out."));
    }, timeoutMs);

    operation.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function toLlmOutput(raw: unknown): LlmOutput {
  const content = extractContent(raw);
  if (typeof content !== "string") {
    throw new OpenAICompatibleProviderError("response", "OpenAI-compatible response is missing message or action.");
  }

  let output: unknown;
  try {
    output = JSON.parse(content);
  } catch {
    throw new OpenAICompatibleProviderError("response", "OpenAI-compatible response is missing message or action.");
  }

  if (!isLlmOutputPayload(output)) {
    throw new OpenAICompatibleProviderError("response", "OpenAI-compatible response is missing message or action.");
  }

  return { message: output.message, action: output.action, raw };
}

function extractContent(raw: unknown): unknown {
  if (!isRecord(raw) || !Array.isArray(raw.choices) || raw.choices.length === 0) {
    return undefined;
  }
  const choice = raw.choices[0];
  return isRecord(choice) && isRecord(choice.message) ? choice.message.content : undefined;
}

function isLlmOutputPayload(value: unknown): value is { message: string; action: unknown } {
  return isRecord(value) && typeof value.message === "string" && "action" in value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
