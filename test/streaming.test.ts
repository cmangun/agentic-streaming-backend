import { describe, it, expect } from "vitest";
import { SSETransport } from "../src/streaming/sseTransport.js";
import { TokenStreamer } from "../src/streaming/tokenStreamer.js";
import { EventComposer } from "../src/streaming/eventComposer.js";
import { ChannelManager } from "../src/streaming/channelManager.js";

describe("SSETransport", () => {
  it("formats events correctly", () => {
    const transport = new SSETransport();
    const formatted = transport.formatEvent({ event: "message", data: "hello", id: "1" });
    expect(formatted).toContain("id: 1\n");
    expect(formatted).toContain("event: message\n");
    expect(formatted).toContain("data: hello\n");
    expect(formatted.endsWith("\n\n")).toBe(true);
  });

  it("handles multi-line data", () => {
    const transport = new SSETransport();
    const formatted = transport.formatEvent({ event: "message", data: "line1\nline2" });
    expect(formatted).toContain("data: line1\n");
    expect(formatted).toContain("data: line2\n");
  });

  it("creates events with auto-incrementing IDs", () => {
    const transport = new SSETransport();
    const e1 = transport.createEvent("test", { value: 1 });
    const e2 = transport.createEvent("test", { value: 2 });
    expect(e1.id).toBe("1");
    expect(e2.id).toBe("2");
  });

  it("returns proper SSE headers", () => {
    const transport = new SSETransport();
    const headers = transport.getHeaders();
    expect(headers["Content-Type"]).toBe("text/event-stream");
    expect(headers["Cache-Control"]).toBe("no-cache");
  });
});

describe("TokenStreamer", () => {
  it("buffers tokens until chunk size", () => {
    const transport = new SSETransport();
    const streamer = new TokenStreamer(transport, { chunkSize: 10 });
    expect(streamer.push("Hi")).toBeNull();
    expect(streamer.getBufferSize()).toBe(2);
  });

  it("flushes when chunk size reached", () => {
    const transport = new SSETransport();
    const streamer = new TokenStreamer(transport, { chunkSize: 5 });
    streamer.push("Hel");
    const event = streamer.push("lo!");
    expect(event).not.toBeNull();
    expect(event!.event).toBe("token");
  });

  it("finalizes with done event", () => {
    const transport = new SSETransport();
    const streamer = new TokenStreamer(transport, { chunkSize: 5 });
    streamer.push("Hello world test");
    const done = streamer.finalize();
    expect(done.event).toBe("done");
  });
});

describe("EventComposer", () => {
  it("composes a full agent turn timeline", () => {
    const transport = new SSETransport();
    const composer = new EventComposer(transport);

    composer.start({ requestId: "req-1" });
    composer.thinking("Looking up benefits...");
    composer.toolCall("lookup_benefits", { query: "deductible" });
    composer.toolResult("lookup_benefits", { deductible: "$1500" }, true);
    composer.token("Your ");
    composer.token("deductible ");
    composer.token("is $1500.");
    composer.done({ tokens: 3 });

    const timeline = composer.getTimeline();
    expect(timeline.length).toBe(8);
    expect(composer.getPhaseCount("token")).toBe(3);
    expect(timeline[0].phase).toBe("start");
    expect(timeline[timeline.length - 1].phase).toBe("done");
  });

  it("handles error events", () => {
    const transport = new SSETransport();
    const composer = new EventComposer(transport);
    composer.start();
    composer.error("Something went wrong", "ERR_500");
    expect(composer.getPhaseCount("error")).toBe(1);
  });
});

describe("ChannelManager", () => {
  it("creates and manages channels", () => {
    const mgr = new ChannelManager();
    mgr.create("ch-1");
    mgr.subscribe("ch-1", "client-a");
    mgr.subscribe("ch-1", "client-b");
    expect(mgr.getSubscriberCount("ch-1")).toBe(2);
    expect(mgr.getSubscribers("ch-1")).toContain("client-a");
  });

  it("unsubscribes clients", () => {
    const mgr = new ChannelManager();
    mgr.create("ch-1");
    mgr.subscribe("ch-1", "client-a");
    mgr.unsubscribe("ch-1", "client-a");
    expect(mgr.getSubscriberCount("ch-1")).toBe(0);
  });

  it("prunes inactive empty channels", () => {
    const mgr = new ChannelManager();
    const ch = mgr.create("ch-old");
    // Simulate old activity
    ch.lastActivity = Date.now() - 100000;
    const pruned = mgr.pruneInactive(50000);
    expect(pruned).toContain("ch-old");
  });
});
