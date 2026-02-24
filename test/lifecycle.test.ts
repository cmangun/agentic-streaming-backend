import { describe, it, expect } from "vitest";
import { ConnectionPool } from "../src/lifecycle/connectionPool.js";
import { Heartbeat } from "../src/lifecycle/heartbeat.js";
import { GracefulShutdown } from "../src/lifecycle/gracefulShutdown.js";

describe("ConnectionPool", () => {
  it("adds and retrieves connections", () => {
    const pool = new ConnectionPool();
    const conn = pool.add("conn-1", "client-a", "ch-1");
    expect(conn).not.toBeNull();
    expect(pool.get("conn-1")?.clientId).toBe("client-a");
  });

  it("enforces max connections", () => {
    const pool = new ConnectionPool({ maxConnections: 2, maxConnectionsPerClient: 10, idleTimeoutMs: 60000 });
    pool.add("c1", "a", "ch");
    pool.add("c2", "b", "ch");
    expect(pool.add("c3", "c", "ch")).toBeNull();
  });

  it("enforces per-client limits", () => {
    const pool = new ConnectionPool({ maxConnections: 100, maxConnectionsPerClient: 1, idleTimeoutMs: 60000 });
    pool.add("c1", "client-a", "ch");
    expect(pool.add("c2", "client-a", "ch")).toBeNull();
  });

  it("removes connections", () => {
    const pool = new ConnectionPool();
    pool.add("c1", "a", "ch");
    pool.remove("c1");
    expect(pool.getSize()).toBe(0);
  });

  it("finds connections by channel", () => {
    const pool = new ConnectionPool();
    pool.add("c1", "a", "ch-1");
    pool.add("c2", "b", "ch-1");
    pool.add("c3", "c", "ch-2");
    expect(pool.getByChannel("ch-1").length).toBe(2);
  });

  it("pings connections", () => {
    const pool = new ConnectionPool();
    pool.add("c1", "a", "ch");
    expect(pool.ping("c1")).toBe(true);
    expect(pool.ping("nonexistent")).toBe(false);
  });
});

describe("Heartbeat", () => {
  it("registers and beats", () => {
    const hb = new Heartbeat();
    hb.register("conn-1");
    expect(hb.isHealthy("conn-1")).toBe(true);
    expect(hb.beat("conn-1")).toBe(true);
  });

  it("detects unhealthy connections", () => {
    const hb = new Heartbeat({ intervalMs: 10, timeoutMs: 20 });
    const entry = hb.register("conn-1");
    // Simulate old timestamp
    entry.lastBeat = Date.now() - 50;
    const unhealthy = hb.check();
    expect(unhealthy).toContain("conn-1");
  });

  it("unregisters connections", () => {
    const hb = new Heartbeat();
    hb.register("conn-1");
    hb.unregister("conn-1");
    expect(hb.isHealthy("conn-1")).toBe(false);
  });
});

describe("GracefulShutdown", () => {
  it("executes hooks in priority order", async () => {
    const shutdown = new GracefulShutdown();
    const order: string[] = [];
    shutdown.registerHook("second", () => { order.push("second"); }, 20);
    shutdown.registerHook("first", () => { order.push("first"); }, 10);
    shutdown.registerHook("third", () => { order.push("third"); }, 30);

    const result = await shutdown.shutdown();
    expect(order).toEqual(["first", "second", "third"]);
    expect(result.phase).toBe("terminated");
    expect(result.executed.length).toBe(3);
  });

  it("captures hook errors", async () => {
    const shutdown = new GracefulShutdown();
    shutdown.registerHook("failing", () => { throw new Error("oops"); });
    const result = await shutdown.shutdown();
    expect(result.errors.length).toBe(1);
    expect(result.errors[0]).toContain("oops");
  });

  it("tracks shutdown phase", async () => {
    const shutdown = new GracefulShutdown();
    expect(shutdown.getPhase()).toBe("running");
    expect(shutdown.isShuttingDown()).toBe(false);
    await shutdown.shutdown();
    expect(shutdown.getPhase()).toBe("terminated");
    expect(shutdown.isShuttingDown()).toBe(true);
  });
});
