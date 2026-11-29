import 'server-only';
import type { Ratelimit } from '@upstash/ratelimit';

const SWEEP_EVERY_MS = 60_000;

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSec: number };

export interface RateLimiter {
  hit(key: string): Promise<RateLimitResult>;
}

const retryAfter = (resetAtMs: number, now: number) => Math.max(1, Math.ceil((resetAtMs - now) / 1000));

export class MemorySlidingWindow implements RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(limit: number, windowMs: number, maxKeys = 10_000) {
    this.limit = limit; this.windowMs = windowMs; this.maxKeys = maxKeys;
    // unref: the sweeping never keeps the server process alive on its own
    setInterval(() => this.sweep(Date.now() - this.windowMs), SWEEP_EVERY_MS).unref?.();
  }

  async hit(key: string): Promise<RateLimitResult> {
    const now = Date.now(), since = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter(t => t > since);
    this.hits.delete(key); // re-insert: Map order = least recently seen first
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return { ok: false, retryAfterSec: retryAfter(recent[0] + this.windowMs, now) };
    }
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > this.maxKeys) this.sweep(since);
    return { ok: true };
  }

  private sweep(since: number) {
    for (const [k, times] of this.hits) if (times[times.length - 1] <= since) this.hits.delete(k);
    for (const k of this.hits.keys()) { if (this.hits.size <= this.maxKeys) break; this.hits.delete(k); }
  }
}

/**
 * Upstash Ratelimit (sliding window in Redis, shared by every instance). If Redis cannot be reached the hit passes
 * (fails open, `onError` is told): the proof of work and the single-use check still stand, and a Redis hiccup never
 * locks real visitors out. Ratelimit itself also lets a hit through after its `timeout`.
 */
export class UpstashSlidingWindow implements RateLimiter {
  private readonly limiter: Pick<Ratelimit, 'limit'>;
  private readonly onError: () => void;

  constructor(limiter: Pick<Ratelimit, 'limit'>, onError: () => void = () => {}) {
    this.limiter = limiter; this.onError = onError;
  }

  async hit(key: string): Promise<RateLimitResult> {
    try {
      const { success, reset } = await this.limiter.limit(key);
      return success ? { ok: true } : { ok: false, retryAfterSec: retryAfter(reset, Date.now()) };
    } catch {
      this.onError();
      return { ok: true };
    }
  }
}
