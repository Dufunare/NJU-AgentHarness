export class NoProgressTracker {
  private lastFingerprint: string | undefined;
  private repeatCount = 0;

  constructor(private readonly threshold: number) {
    if (!Number.isInteger(threshold) || threshold < 1) {
      throw new Error("No-progress threshold must be a positive integer.");
    }
  }

  record(fingerprint: string): boolean {
    const normalizedFingerprint = fingerprint.trim().replace(/\s+/g, " ");
    if (normalizedFingerprint === this.lastFingerprint) {
      this.repeatCount += 1;
    } else {
      this.lastFingerprint = normalizedFingerprint;
      this.repeatCount = 1;
    }
    return this.repeatCount >= this.threshold;
  }
}
