export interface SSEEvent {
  event: string;
  data: string;
  id?: string;
  retry?: number;
}

export interface SSEConnectionInfo {
  id: string;
  clientId: string;
  channel: string;
  connectedAt: number;
  lastEventId: string;
  isAlive: boolean;
}

export class SSETransport {
  private eventCounter = 0;

  formatEvent(event: SSEEvent): string {
    let output = "";
    if (event.id) output += `id: ${event.id}\n`;
    if (event.event) output += `event: ${event.event}\n`;
    if (event.retry !== undefined) output += `retry: ${event.retry}\n`;

    // Handle multi-line data
    const lines = event.data.split("\n");
    for (const line of lines) {
      output += `data: ${line}\n`;
    }
    output += "\n";
    return output;
  }

  createEvent(type: string, payload: unknown): SSEEvent {
    this.eventCounter++;
    return {
      event: type,
      data: typeof payload === "string" ? payload : JSON.stringify(payload),
      id: String(this.eventCounter),
    };
  }

  createHeartbeat(): SSEEvent {
    return { event: "heartbeat", data: "", id: undefined };
  }

  formatComment(comment: string): string {
    return `: ${comment}\n\n`;
  }

  getHeaders(): Record<string, string> {
    return {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    };
  }

  getEventCount(): number {
    return this.eventCounter;
  }
}
