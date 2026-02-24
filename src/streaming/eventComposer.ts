import { SSETransport, SSEEvent } from "./sseTransport.js";

export type EventPhase = "start" | "thinking" | "tool_call" | "tool_result" | "token" | "error" | "done";

export interface ComposedEvent {
  phase: EventPhase;
  event: SSEEvent;
  timestamp: number;
}

export class EventComposer {
  private transport: SSETransport;
  private timeline: ComposedEvent[] = [];

  constructor(transport: SSETransport) {
    this.transport = transport;
  }

  start(metadata: Record<string, unknown> = {}): ComposedEvent {
    return this.compose("start", { status: "started", ...metadata });
  }

  thinking(thought: string): ComposedEvent {
    return this.compose("thinking", { thought });
  }

  toolCall(toolName: string, params: Record<string, unknown>): ComposedEvent {
    return this.compose("tool_call", { tool: toolName, params });
  }

  toolResult(toolName: string, result: unknown, success: boolean): ComposedEvent {
    return this.compose("tool_result", { tool: toolName, result, success });
  }

  token(text: string): ComposedEvent {
    return this.compose("token", { text });
  }

  error(message: string, code?: string): ComposedEvent {
    return this.compose("error", { message, code });
  }

  done(summary: Record<string, unknown> = {}): ComposedEvent {
    return this.compose("done", { status: "completed", ...summary });
  }

  getTimeline(): ComposedEvent[] {
    return [...this.timeline];
  }

  getPhaseCount(phase: EventPhase): number {
    return this.timeline.filter((e) => e.phase === phase).length;
  }

  private compose(phase: EventPhase, payload: unknown): ComposedEvent {
    const event = this.transport.createEvent(phase, payload);
    const composed: ComposedEvent = { phase, event, timestamp: Date.now() };
    this.timeline.push(composed);
    return composed;
  }
}
