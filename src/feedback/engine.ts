import { classifyFeedback } from "./classifier.js";
import type { FeedbackEngine, FeedbackInput, FeedbackResult, NoProgressDecision, RetryState } from "../types.js";

export type FeedbackEngineOptions = {
  noProgressThreshold: number;
};

export function createFeedbackEngine(options: FeedbackEngineOptions): FeedbackEngine {
  return new StatefulFeedbackEngine(options.noProgressThreshold);
}

export class StatefulFeedbackEngine implements FeedbackEngine {
  private state: RetryState = { repeatCount: 0 };

  constructor(private readonly noProgressThreshold: number) {
    if (!Number.isInteger(noProgressThreshold) || noProgressThreshold < 1) {
      throw new Error("No-progress threshold must be a positive integer.");
    }
  }

  classify(input: FeedbackInput): FeedbackResult {
    return classifyFeedback(input);
  }

  recordProgress(fingerprint: string): NoProgressDecision {
    const repeatCount = this.state.lastFingerprint === fingerprint ? this.state.repeatCount + 1 : 1;
    this.state = { lastFingerprint: fingerprint, repeatCount };

    return repeatCount >= this.noProgressThreshold
      ? { kind: "stop", classification: "no_progress", repeatCount }
      : { kind: "continue", repeatCount };
  }

  snapshot(): RetryState {
    return { ...this.state };
  }

  restore(state: RetryState): void {
    this.state = { ...state };
  }
}
