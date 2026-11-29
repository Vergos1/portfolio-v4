import 'server-only';
import type { Redis } from '@upstash/redis';

export interface ReplayStore {
  /**
   * Marks `key` as used until `expiresAtMs`. True if it was new, false if it had been used already.
   * Rejects when the store cannot answer: the caller refuses the brief then (a used challenge must never pass twice).
   */
  claim(key: string, expiresAtMs: number): Promise<boolean>;
}

/** In memory. Bounded: when full of live entries it refuses new ones (fails closed) rather than forgetting used ones. */
export class MemoryReplayStore implements ReplayStore {
  private readonly used = new Map<string, number>();
  private readonly maxEntries: number;

  constructor(maxEntries = 20_000) {
    this.maxEntries = maxEntries;
  }

  async claim(key: string, expiresAtMs: number): Promise<boolean> {
    const now = Date.now();
    const seen = this.used.get(key);
    if (seen !== undefined && seen > now) return false;
    if (this.used.size >= this.maxEntries) {
      for (const [k, exp] of this.used) if (exp <= now) this.used.delete(k);
      if (this.used.size >= this.maxEntries) return false;
    }
    this.used.set(key, expiresAtMs);
    return true;
  }
}

export class RedisReplayStore implements ReplayStore {
  private readonly redis: Pick<Redis, 'set'>;
  private readonly prefix: string;

  constructor(redis: Pick<Redis, 'set'>, prefix = 'brief:altcha:') {
    this.redis = redis; this.prefix = prefix;
  }

  async claim(key: string, expiresAtMs: number): Promise<boolean> {
    const pxat = Math.ceil(expiresAtMs);
    if (pxat <= Date.now()) return false; // already expired: nothing to remember, and never good
    return (await this.redis.set(this.prefix + key, '1', { nx: true, pxat })) === 'OK';
  }
}
