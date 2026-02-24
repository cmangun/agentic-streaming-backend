import { describe, it, expect } from "vitest";
import { BackpressureController } from "../src/resilience/backpressure.js";
import { RetryPolicy } from "../src/resilience/retryPolicy.js";
import { CircuitBreaker } from "../src/resilience/circuitBreaker.js";
import { AbortManager } from "../src/resilience/abortManager.js";

describe("BackpressureController", () => {
  it("starts in flowing state", () => {
    const bp = new BackpressureController();
    expect(bp.getState()).toBe("flowing");
    expect(bp.canAccept()).toBe(true);
  });

  it("transitions to paused at high water mark", () => {
    const bp = new BackpressureController({ highWaterMark: 3, lowWaterMark: 1, maxQueueSize: 10 });
    bp.enqueue();
    bp.enqueue();
    bp.enqueue();
    expect(bp.getState()).toBe("paused");
  });

  it("resumes flowing at low water mark", () => {
    const bp = new BackpressureController({ highWaterMark: 3, lowWaterMark: 1, maxQueueSize: 10 });
    bp.enqueue();
    bp.enqueue();
    bp.enqueue();
    expect(bp.getState()).toBe("paused");
    bp.dequeue();
    bp.dequeue();
    expect(bp.getState()).toBe("flowing");
  });

  it("drops events at max queue", () => {
    const bp = new BackpressureController({ highWaterMark: 2, lowWaterMark: 1, maxQueueSize: 3 });
    bp.enqueue();
    bp.enqueue();
    bp.enqueue();
    const accepted = bp.enqueue();
    expect(accepted).toBe(false);
    expect(bp.getDroppedCount()).toBe(1);
  });

  it("tracks utilization", () => {
    const bp = new BackpressureController({ highWaterMark: 50, lowWaterMark: 10, maxQueueSize: 100 });
    for (let i = 0; i < 50; i++) bp.enqueue();
    expect(bp.getUtilization()).toBe(0.5);
  });
});

describe("RetryPolicy", () => {
  it("allows retries for retryable errors", () => {
    const policy = new RetryPolicy();
    expect(policy.shouldRetry(0, "ECONNRESET")).toBe(true);
    expect(policy.shouldRetry(0, "ETIMEDOUT")).toBe(true);
  });

  it("rejects non-retryable errors", () => {
    const policy = new RetryPolicy();
    expect(policy.shouldRetry(0, "INVALID_INPUT")).toBe(false);
  });

  it("respects max retries", () => {
    const policy = new RetryPolicy({ maxRetries: 2 });
    expect(policy.shouldRetry(0, "ECONNRESET")).toBe(true);
    expect(policy.shouldRetry(1, "ECONNRESET")).toBe(true);
    expect(policy.shouldRetry(2, "ECONNRESET")).toBe(false);
  });

  it("calculates exponential backoff delay", () => {
    const policy = new RetryPolicy({ baseDelayMs: 100, backoffMultiplier: 2 });
    const d0 = policy.getDelay(0);
    const d1 = policy.getDelay(1);
    const d2 = policy.getDelay(2);
    // With jitter, delay 1 should be roughly 2x delay 0
    expect(d1).toBeGreaterThan(d0);
    expect(d2).toBeGreaterThan(d1);
  });

  it("records attempts", () => {
    const policy = new RetryPolicy();
    policy.recordAttempt(0, "ECONNRESET");
    policy.recordAttempt(1, "ECONNRESET");
    expect(policy.getAttempts().length).toBe(2);
  });
});

describe("CircuitBreaker", () => {
  it("starts closed", () => {
    const cb = new CircuitBreaker();
    expect(cb.getState()).toBe("closed");
    expect(cb.canExecute()).toBe(true);
  });

  it("opens after failure threshold", () => {
    const cb = new CircuitBreaker({ failureThreshold: 3, resetTimeoutMs: 100 });
    cb.recordFailure();
    cb.recordFailure();
    cb.recordFailure();
    expect(cb.getState()).toBe("open");
    expect(cb.canExecute()).toBe(false);
  });

  it("resets failure count on success", () => {
    const cb = new CircuitBreaker({ failureThreshold: 3 });
    cb.recordFailure();
    cb.recordFailure();
    cb.recordSuccess();
    expect(cb.getFailureCount()).toBe(0);
    expect(cb.getState()).toBe("closed");
  });

  it("transitions to half-open after timeout", async () => {
    const cb = new CircuitBreaker({ failureThreshold: 2, resetTimeoutMs: 50 });
    cb.recordFailure();
    cb.recordFailure();
    expect(cb.getState()).toBe("open");
    await new Promise((r) => setTimeout(r, 60));
    expect(cb.getState()).toBe("half-open");
    expect(cb.canExecute()).toBe(true);
  });
});

describe("AbortManager", () => {
  it("creates and tracks abort entries", () => {
    const mgr = new AbortManager();
    const entry = mgr.create("req-1");
    expect(entry.id).toBe("req-1");
    expect(mgr.isAborted("req-1")).toBe(false);
  });

  it("aborts entries", () => {
    const mgr = new AbortManager();
    mgr.create("req-1");
    mgr.abort("req-1", "timeout");
    expect(mgr.isAborted("req-1")).toBe(true);
  });

  it("aborts all entries", () => {
    const mgr = new AbortManager();
    mgr.create("req-1");
    mgr.create("req-2");
    const count = mgr.abortAll("shutdown");
    expect(count).toBe(2);
    expect(mgr.getActive().length).toBe(0);
  });
});
