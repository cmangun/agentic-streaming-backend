export interface AbortEntry {
  id: string;
  controller: { abort: (reason?: string) => void; signal: { aborted: boolean } };
  createdAt: number;
  reason: string | null;
}

export class AbortManager {
  private entries: Map<string, AbortEntry> = new Map();

  create(id: string): AbortEntry {
    // Simple signal implementation for environments without AbortController
    let aborted = false;
    let abortReason: string | null = null;
    const controller = {
      abort: (reason?: string) => {
        aborted = true;
        abortReason = reason ?? "aborted";
      },
      signal: {
        get aborted() {
          return aborted;
        },
      },
    };

    const entry: AbortEntry = {
      id,
      controller,
      createdAt: Date.now(),
      reason: null,
    };

    this.entries.set(id, entry);
    return entry;
  }

  abort(id: string, reason = "client_disconnect"): boolean {
    const entry = this.entries.get(id);
    if (!entry) return false;
    entry.controller.abort(reason);
    entry.reason = reason;
    return true;
  }

  isAborted(id: string): boolean {
    return this.entries.get(id)?.controller.signal.aborted ?? false;
  }

  remove(id: string): boolean {
    return this.entries.delete(id);
  }

  abortAll(reason = "shutdown"): number {
    let count = 0;
    for (const entry of this.entries.values()) {
      if (!entry.controller.signal.aborted) {
        entry.controller.abort(reason);
        entry.reason = reason;
        count++;
      }
    }
    return count;
  }

  getActive(): AbortEntry[] {
    return Array.from(this.entries.values()).filter((e) => !e.controller.signal.aborted);
  }

  getCount(): number {
    return this.entries.size;
  }
}
