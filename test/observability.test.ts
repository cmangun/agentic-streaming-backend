import { describe, it, expect } from "vitest";
import { Metrics } from "../src/observability/metrics.js";
import { StreamLogger } from "../src/observability/logger.js";
import { HealthCheck } from "../src/observability/healthCheck.js";

describe("Metrics", () => {
  it("increments counters", () => {
    const m = new Metrics();
    m.incrementCounter("requests");
    m.incrementCounter("requests");
    m.incrementCounter("requests", {}, 3);
    expect(m.getCounter("requests")).toBe(5);
  });

  it("sets gauges", () => {
    const m = new Metrics();
    m.setGauge("connections", 42);
    expect(m.getGauge("connections")).toBe(42);
    m.setGauge("connections", 10);
    expect(m.getGauge("connections")).toBe(10);
  });

  it("records histogram stats", () => {
    const m = new Metrics();
    m.recordHistogram("latency", 10);
    m.recordHistogram("latency", 20);
    m.recordHistogram("latency", 30);
    m.recordHistogram("latency", 100);
    const stats = m.getHistogramStats("latency");
    expect(stats).not.toBeNull();
    expect(stats!.min).toBe(10);
    expect(stats!.max).toBe(100);
    expect(stats!.avg).toBe(40);
    expect(stats!.count).toBe(4);
  });

  it("handles labeled metrics", () => {
    const m = new Metrics();
    m.incrementCounter("requests", { method: "GET" });
    m.incrementCounter("requests", { method: "POST" });
    expect(m.getCounter("requests", { method: "GET" })).toBe(1);
    expect(m.getCounter("requests", { method: "POST" })).toBe(1);
  });
});

describe("StreamLogger", () => {
  it("logs at correct levels", () => {
    const logger = new StreamLogger("test", "debug");
    logger.debug("d");
    logger.info("i");
    logger.warn("w");
    logger.error("e");
    expect(logger.getEntries().length).toBe(4);
  });

  it("filters by minimum level", () => {
    const logger = new StreamLogger("test", "warn");
    logger.debug("skip");
    logger.info("skip");
    logger.warn("keep");
    logger.error("keep");
    expect(logger.getEntries().length).toBe(2);
  });
});

describe("HealthCheck", () => {
  it("reports healthy when all checks pass", () => {
    const hc = new HealthCheck();
    hc.registerCheck("db", () => ({ name: "db", status: "healthy", message: "Connected" }));
    hc.registerCheck("cache", () => ({ name: "cache", status: "healthy", message: "Ready" }));
    const health = hc.evaluate();
    expect(health.status).toBe("healthy");
    expect(health.components.length).toBe(2);
  });

  it("reports degraded when one component is degraded", () => {
    const hc = new HealthCheck();
    hc.registerCheck("db", () => ({ name: "db", status: "healthy", message: "ok" }));
    hc.registerCheck("cache", () => ({ name: "cache", status: "degraded", message: "slow" }));
    const health = hc.evaluate();
    expect(health.status).toBe("degraded");
  });

  it("reports unhealthy when a check fails", () => {
    const hc = new HealthCheck();
    hc.registerCheck("db", () => { throw new Error("Connection refused"); });
    const health = hc.evaluate();
    expect(health.status).toBe("unhealthy");
  });

  it("tracks uptime", () => {
    const hc = new HealthCheck();
    expect(hc.getUptime()).toBeGreaterThanOrEqual(0);
  });
});
