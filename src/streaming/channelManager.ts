export interface Channel {
  id: string;
  subscribers: Set<string>;
  createdAt: number;
  lastActivity: number;
}

export class ChannelManager {
  private channels: Map<string, Channel> = new Map();

  create(channelId: string): Channel {
    if (this.channels.has(channelId)) {
      return this.channels.get(channelId)!;
    }
    const channel: Channel = {
      id: channelId,
      subscribers: new Set(),
      createdAt: Date.now(),
      lastActivity: Date.now(),
    };
    this.channels.set(channelId, channel);
    return channel;
  }

  subscribe(channelId: string, clientId: string): boolean {
    const channel = this.channels.get(channelId);
    if (!channel) return false;
    channel.subscribers.add(clientId);
    channel.lastActivity = Date.now();
    return true;
  }

  unsubscribe(channelId: string, clientId: string): boolean {
    const channel = this.channels.get(channelId);
    if (!channel) return false;
    const removed = channel.subscribers.delete(clientId);
    channel.lastActivity = Date.now();
    return removed;
  }

  getSubscribers(channelId: string): string[] {
    const channel = this.channels.get(channelId);
    if (!channel) return [];
    return Array.from(channel.subscribers);
  }

  getSubscriberCount(channelId: string): number {
    return this.channels.get(channelId)?.subscribers.size ?? 0;
  }

  delete(channelId: string): boolean {
    return this.channels.delete(channelId);
  }

  listChannels(): Channel[] {
    return Array.from(this.channels.values());
  }

  pruneInactive(maxIdleMs: number): string[] {
    const now = Date.now();
    const pruned: string[] = [];
    for (const [id, channel] of this.channels) {
      if (now - channel.lastActivity > maxIdleMs && channel.subscribers.size === 0) {
        this.channels.delete(id);
        pruned.push(id);
      }
    }
    return pruned;
  }
}
