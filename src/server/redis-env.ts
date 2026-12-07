import 'server-only';

/* No other imports: tests/unit runs this file in plain Node. */

/** The REST credentials of Upstash Redis: its own names, or the KV_* ones the Vercel Marketplace integration creates. */
export function readRedisEnv(env: Record<string, string | undefined>): { url: string; token: string } {
  const pair = (url?: string, token?: string) => ({ url: url?.trim() ?? '', token: token?.trim() ?? '' });
  const own = pair(env.UPSTASH_REDIS_REST_URL, env.UPSTASH_REDIS_REST_TOKEN);
  return own.url || own.token ? own : pair(env.KV_REST_API_URL, env.KV_REST_API_TOKEN);
}
