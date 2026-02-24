export interface HeartbeatConfig {
  intervalMs: number;
  timeoutMs: number;
}

export interface HeartbeatEntry {
  id: string;
  lastBeat: number;
  missedBeats: number;
  isHealthy: boolean;
}

const DEFAULTS: HeartbeatConfig = {
  intervalMs: 30000,
  timeoutMs: 90000,
};

export class Heartbeat {
  private config: HeartbeatConfig;
  private entries: Map<string, HeartbeatEntry> = new Map();

  constructor(config: Partial<HeartbeatConfig> = {}) {
    this.config = { ...DEFAULTS, ...config };
  }

  register(id: string): HeartbeatEntry {
    const entry: HeartbeatEntry = {
      id,
      lastBeat: Date.now(),
      missedBeats: 0,
      isHealthy: true,
    };
    this.entries.set(id, entry);
    return entry;
  }

  beat(id: string): boolean {
    const entry = this.entries.get(id);
    if (!entry) return false;
    entry.lastBeat = Date.now();
    entry.missedBeats = 0;
    entry.isHealthy = true;
    return true;
  }

  check(): string[] {
    const now = Date.now();
    const unhealthy: string[] = [];

    for (const entry of this.entries.values()) {
      const elapsed = now - entry.lastBeat;
      if (elapsed > this.config.intervalMs) {
        entry.missedBeats = Math.floor(elapsed / this.config.intervalMs);
      }
      if (elapsed > this.config.timeoutMs) {
        entry.isHealthy = false;
        unhealthy.push(entry.id);
      }
    }

    return unhealthy;
  }

  unregister(id: string): boolean {
    return this.entries.delete(id);
  }

  isHealthy(id: string): boolean {
    return this.entries.get(id)?.isHealthy ?? false;
  }

  getAll(): HeartbeatEntry[] {
    return Array.from(this.entries.values());
  }
}
