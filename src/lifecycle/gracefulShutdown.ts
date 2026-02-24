export type ShutdownPhase = "running" | "draining" | "closing" | "terminated";

export interface ShutdownHook {
  name: string;
  priority: number;
  handler: () => Promise<void> | void;
}

export class GracefulShutdown {
  private phase: ShutdownPhase = "running";
  private hooks: ShutdownHook[] = [];
  private drainTimeoutMs: number;
  private executedHooks: string[] = [];

  constructor(drainTimeoutMs = 30000) {
    this.drainTimeoutMs = drainTimeoutMs;
  }

  registerHook(name: string, handler: () => Promise<void> | void, priority = 10): void {
    this.hooks.push({ name, priority, handler });
  }

  async shutdown(): Promise<{ phase: ShutdownPhase; executed: string[]; errors: string[] }> {
    const errors: string[] = [];

    // Phase 1: Draining
    this.phase = "draining";

    // Phase 2: Execute hooks in priority order (lower = first)
    this.phase = "closing";
    const sorted = [...this.hooks].sort((a, b) => a.priority - b.priority);

    for (const hook of sorted) {
      try {
        await hook.handler();
        this.executedHooks.push(hook.name);
      } catch (err) {
        errors.push(`${hook.name}: ${String(err)}`);
      }
    }

    // Phase 3: Terminated
    this.phase = "terminated";

    return {
      phase: this.phase,
      executed: [...this.executedHooks],
      errors,
    };
  }

  getPhase(): ShutdownPhase {
    return this.phase;
  }

  isShuttingDown(): boolean {
    return this.phase !== "running";
  }

  getHookCount(): number {
    return this.hooks.length;
  }
}
