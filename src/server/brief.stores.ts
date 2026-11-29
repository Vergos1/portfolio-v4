import 'server-only';
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { BRIEF_RATE } from '@/constants';
import { logWarn } from './log';
import { MemorySlidingWindow, UpstashSlidingWindow, type RateLimiter } from './rate-limit';
import { MemoryReplayStore, RedisReplayStore, type ReplayStore } from './replay-store';

export type BriefStores = {
  limits: { submit: RateLimiter; challenge: RateLimiter };
  used: ReplayStore;
  kind: 'redis' | 'memory';
};

/** Upstash answers fast; past this a rate-limit hit passes rather than holding the visitor up. */
const REDIS_TIMEOUT_MS = 2000;
const PREFIX = 'brief';

let warnedRedis = false;
const redisTrouble = () => {
  if (!warnedRedis) { warnedRedis = true; logWarn('rate store unreachable, hits pass for now'); }
};

const memoryStores = (): BriefStores => ({
  limits: {
    submit: new MemorySlidingWindow(BRIEF_RATE.submit.limit, BRIEF_RATE.submit.windowMs),
    challenge: new MemorySlidingWindow(BRIEF_RATE.challenge.limit, BRIEF_RATE.challenge.windowMs),
  },
  used: new MemoryReplayStore(),
  kind: 'memory',
});

function redisStores(url: string, token: string): BriefStores {
  // telemetry off: no SDK and platform details go to Upstash; two quick retries, then the caller decides
  const redis = new Redis({ url, token, enableTelemetry: false, retry: { retries: 2, backoff: n => 50 * 2 ** n } });
  const window = (rate: { limit: number; windowMs: number }, name: string) => new UpstashSlidingWindow(new Ratelimit({
    redis, prefix: `${PREFIX}:rate:${name}`, limiter: Ratelimit.slidingWindow(rate.limit, `${rate.windowMs} ms`),
    timeout: REDIS_TIMEOUT_MS, analytics: false,
  }), redisTrouble);
  return {
    limits: { submit: window(BRIEF_RATE.submit, 'submit'), challenge: window(BRIEF_RATE.challenge, 'challenge') },
    used: new RedisReplayStore(redis, `${PREFIX}:altcha:`),
    kind: 'redis',
  };
}

export function createBriefStores(env: Record<string, string | undefined> = process.env): BriefStores {
  const url = env.UPSTASH_REDIS_REST_URL?.trim() ?? '', token = env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? '';
  if (url && token) {
    if (/^https:\/\/[^/?#]+\/?$/.test(url)) return redisStores(url, token);
    logWarn('not configured', { missing: 'UPSTASH_REDIS_REST_URL' }); // a typo must not send the token over plain http
  } else if (url || token) {
    logWarn('not configured', { missing: url ? 'UPSTASH_REDIS_REST_TOKEN' : 'UPSTASH_REDIS_REST_URL' });
  } else if (env.VERCEL === '1') {
    logWarn('memory stores on Vercel: limits and single use are per instance, set UPSTASH_REDIS_REST_URL and _TOKEN');
  }
  return memoryStores();
}
