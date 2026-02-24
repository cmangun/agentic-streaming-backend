export interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  backoffMultiplier: number;
  retryableErrors: string[];
}

export interface RetryAttempt {
  attempt: number;
  delayMs: number;
  error: string;
  timestamp: number;
}

const DEFAULTS: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 100,
  maxDelayMs: 5000,
  backoffMultiplier: 2,
  retryableErrors: ["ECONNRESET", "ETIMEDOUT", "EPIPE", "EAI_AGAIN"],
};

export class RetryPolicy {
  private config: RetryConfig;
  private attempts: RetryAttempt[] = [];

  constructor(config: Partial<RetryConfig> = {}) {
    this.config = { ...DEFAULTS, ...config };
  }

  shouldRetry(attempt: number, error: string): boolean {
    if (attempt >= this.config.maxRetries) return false;
    return this.isRetryable(error);
  }

  getDelay(attempt: number): number {
    const delay = this.config.baseDelayMs * Math.pow(this.config.backoffMultiplier, attempt);
    // Add jitter (10-30%)
    const jitter = delay * (0.1 + Math.random() * 0.2);
    return Math.min(delay + jitter, this.config.maxDelayMs);
  }

  recordAttempt(attempt: number, error: string): RetryAttempt {
    const record: RetryAttempt = {
      attempt,
      delayMs: this.getDelay(attempt),
      error,
      timestamp: Date.now(),
    };
    this.attempts.push(record);
    return record;
  }

  getAttempts(): RetryAttempt[] {
    return [...this.attempts];
  }

  isRetryable(error: string): boolean {
    return this.config.retryableErrors.some((e) => error.includes(e));
  }

  reset(): void {
    this.attempts = [];
  }

  getMaxRetries(): number {
    return this.config.maxRetries;
  }
}
