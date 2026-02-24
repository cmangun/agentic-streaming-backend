export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  component: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export class StreamLogger {
  private component: string;
  private entries: LogEntry[] = [];
  private level: LogLevel;

  private static LEVEL_ORDER: Record<LogLevel, number> = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3,
  };

  constructor(component: string, level: LogLevel = "info") {
    this.component = component;
    this.level = level;
  }

  debug(message: string, metadata?: Record<string, unknown>): void {
    this.log("debug", message, metadata);
  }

  info(message: string, metadata?: Record<string, unknown>): void {
    this.log("info", message, metadata);
  }

  warn(message: string, metadata?: Record<string, unknown>): void {
    this.log("warn", message, metadata);
  }

  error(message: string, metadata?: Record<string, unknown>): void {
    this.log("error", message, metadata);
  }

  getEntries(level?: LogLevel): LogEntry[] {
    if (!level) return [...this.entries];
    const minLevel = StreamLogger.LEVEL_ORDER[level];
    return this.entries.filter((e) => StreamLogger.LEVEL_ORDER[e.level] >= minLevel);
  }

  private log(level: LogLevel, message: string, metadata?: Record<string, unknown>): void {
    if (StreamLogger.LEVEL_ORDER[level] < StreamLogger.LEVEL_ORDER[this.level]) return;
    this.entries.push({
      timestamp: new Date().toISOString(),
      level,
      component: this.component,
      message,
      metadata,
    });
  }
}
