import { describe, expect, test } from "vitest";

import { createFeedbackEngine } from "../../src/feedback/engine.js";

describe("StatefulFeedbackEngine", () => {
  test("starts repeat counting at one for a fresh engine", () => {
    const first = createFeedbackEngine({ noProgressThreshold: 2 });
    const second = createFeedbackEngine({ noProgressThreshold: 2 });

    expect(first.recordProgress("same-fingerprint")).toEqual({ kind: "continue", repeatCount: 1 });
    expect(second.recordProgress("same-fingerprint")).toEqual({ kind: "continue", repeatCount: 1 });
  });

  test("restores a pending run retry state without sharing independent run state", () => {
    const engine = createFeedbackEngine({ noProgressThreshold: 3 });

    engine.restore({ lastFingerprint: "saved", repeatCount: 2 });

    expect(engine.recordProgress("saved")).toEqual({ kind: "stop", classification: "no_progress", repeatCount: 3 });
  });
});
