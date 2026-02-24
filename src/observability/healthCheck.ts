export type HealthStatus = "healthy" | "degraded" | "unhealthy";

export interface ComponentHealth {
  name: string;
  status: HealthStatus;
  message: string;
  latencyMs?: number;
}

export interface SystemHealth {
  status: HealthStatus;
  uptime: number;
  components: ComponentHealth[];
  timestamp: string;
}

export class HealthCheck {
  private startTime: number;
  private checks: Map<string, () => ComponentHealth> = new Map();

  constructor() {
    this.startTime = Date.now();
  }

  registerCheck(name: string, check: () => ComponentHealth): void {
    this.checks.set(name, check);
  }

  evaluate(): SystemHealth {
    const components: ComponentHealth[] = [];
    let worstStatus: HealthStatus = "healthy";

    for (const [name, check] of this.checks) {
      try {
        const result = check();
        components.push(result);
        if (result.status === "unhealthy") worstStatus = "unhealthy";
        else if (result.status === "degraded" && worstStatus !== "unhealthy") worstStatus = "degraded";
      } catch (err) {
        components.push({ name, status: "unhealthy", message: String(err) });
        worstStatus = "unhealthy";
      }
    }

    return {
      status: worstStatus,
      uptime: Date.now() - this.startTime,
      components,
      timestamp: new Date().toISOString(),
    };
  }

  getUptime(): number {
    return Date.now() - this.startTime;
  }
}
