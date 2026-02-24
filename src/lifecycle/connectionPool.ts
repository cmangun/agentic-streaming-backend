export interface PooledConnection {
  id: string;
  clientId: string;
  channel: string;
  connectedAt: number;
  lastPingAt: number;
  isAlive: boolean;
  metadata: Record<string, unknown>;
}

export interface PoolConfig {
  maxConnections: number;
  maxConnectionsPerClient: number;
  idleTimeoutMs: number;
}

const DEFAULTS: PoolConfig = {
  maxConnections: 1000,
  maxConnectionsPerClient: 5,
  idleTimeoutMs: 300000,
};

export class ConnectionPool {
  private connections: Map<string, PooledConnection> = new Map();
  private clientConnections: Map<string, Set<string>> = new Map();
  private config: PoolConfig;

  constructor(config: Partial<PoolConfig> = {}) {
    this.config = { ...DEFAULTS, ...config };
  }

  add(id: string, clientId: string, channel: string, metadata: Record<string, unknown> = {}): PooledConnection | null {
    if (this.connections.size >= this.config.maxConnections) return null;

    const clientConns = this.clientConnections.get(clientId) ?? new Set();
    if (clientConns.size >= this.config.maxConnectionsPerClient) return null;

    const conn: PooledConnection = {
      id,
      clientId,
      channel,
      connectedAt: Date.now(),
      lastPingAt: Date.now(),
      isAlive: true,
      metadata,
    };

    this.connections.set(id, conn);
    clientConns.add(id);
    this.clientConnections.set(clientId, clientConns);
    return conn;
  }

  remove(id: string): boolean {
    const conn = this.connections.get(id);
    if (!conn) return false;

    this.connections.delete(id);
    const clientConns = this.clientConnections.get(conn.clientId);
    if (clientConns) {
      clientConns.delete(id);
      if (clientConns.size === 0) this.clientConnections.delete(conn.clientId);
    }
    return true;
  }

  get(id: string): PooledConnection | undefined {
    return this.connections.get(id);
  }

  ping(id: string): boolean {
    const conn = this.connections.get(id);
    if (!conn) return false;
    conn.lastPingAt = Date.now();
    return true;
  }

  getByChannel(channel: string): PooledConnection[] {
    return Array.from(this.connections.values()).filter((c) => c.channel === channel && c.isAlive);
  }

  pruneIdle(): string[] {
    const now = Date.now();
    const pruned: string[] = [];
    for (const [id, conn] of this.connections) {
      if (now - conn.lastPingAt > this.config.idleTimeoutMs) {
        conn.isAlive = false;
        this.remove(id);
        pruned.push(id);
      }
    }
    return pruned;
  }

  getSize(): number {
    return this.connections.size;
  }

  getClientCount(): number {
    return this.clientConnections.size;
  }
}
