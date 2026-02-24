import { SSETransport, SSEEvent } from "./sseTransport.js";

export interface TokenStreamOptions {
  chunkSize: number;
  flushIntervalMs: number;
  maxBufferSize: number;
}

const DEFAULTS: TokenStreamOptions = {
  chunkSize: 4,
  flushIntervalMs: 50,
  maxBufferSize: 1024,
};

export class TokenStreamer {
  private transport: SSETransport;
  private options: TokenStreamOptions;
  private buffer: string = "";
  private flushed: SSEEvent[] = [];

  constructor(transport: SSETransport, options: Partial<TokenStreamOptions> = {}) {
    this.transport = transport;
    this.options = { ...DEFAULTS, ...options };
  }

  push(token: string): SSEEvent | null {
    this.buffer += token;

    if (this.buffer.length >= this.options.chunkSize) {
      return this.flush();
    }

    if (this.buffer.length >= this.options.maxBufferSize) {
      return this.flush();
    }

    return null;
  }

  flush(): SSEEvent | null {
    if (this.buffer.length === 0) return null;

    const event = this.transport.createEvent("token", { text: this.buffer });
    this.flushed.push(event);
    this.buffer = "";
    return event;
  }

  finalize(): SSEEvent {
    // Flush remaining buffer
    if (this.buffer.length > 0) {
      this.flush();
    }
    return this.transport.createEvent("done", { total_events: this.flushed.length });
  }

  getFlushedEvents(): SSEEvent[] {
    return [...this.flushed];
  }

  getBufferSize(): number {
    return this.buffer.length;
  }
}
