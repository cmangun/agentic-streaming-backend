export interface BackpressureConfig {
  highWaterMark: number;
  lowWaterMark: number;
  maxQueueSize: number;
}

export type BackpressureState = "flowing" | "paused" | "overflow";

const DEFAULTS: BackpressureConfig = {
  highWaterMark: 100,
  lowWaterMark: 25,
  maxQueueSize: 500,
};

export class BackpressureController {
  private config: BackpressureConfig;
  private queueSize = 0;
  private state: BackpressureState = "flowing";
  private droppedCount = 0;
  private totalProcessed = 0;

  constructor(config: Partial<BackpressureConfig> = {}) {
    this.config = { ...DEFAULTS, ...config };
  }

  canAccept(): boolean {
    return this.state !== "overflow";
  }

  enqueue(): boolean {
    if (this.queueSize >= this.config.maxQueueSize) {
      this.state = "overflow";
      this.droppedCount++;
      return false;
    }

    this.queueSize++;

    if (this.queueSize >= this.config.highWaterMark && this.state === "flowing") {
      this.state = "paused";
    }

    return true;
  }

  dequeue(): void {
    if (this.queueSize > 0) {
      this.queueSize--;
      this.totalProcessed++;
    }

    if (this.queueSize <= this.config.lowWaterMark && this.state !== "flowing") {
      this.state = "flowing";
    }
  }

  getState(): BackpressureState {
    return this.state;
  }

  getQueueSize(): number {
    return this.queueSize;
  }

  getDroppedCount(): number {
    return this.droppedCount;
  }

  getTotalProcessed(): number {
    return this.totalProcessed;
  }

  reset(): void {
    this.queueSize = 0;
    this.state = "flowing";
    this.droppedCount = 0;
    this.totalProcessed = 0;
  }

  getUtilization(): number {
    return this.queueSize / this.config.maxQueueSize;
  }
}
