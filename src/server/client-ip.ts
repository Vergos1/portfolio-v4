import 'server-only';

/* Whose request this is, for the brief's per-address limits. Only headers a trusted hop wrote count; a header the
   visitor can send themselves never does:
   - Vercel (VERCEL=1, set by the platform): x-vercel-forwarded-for, then x-real-ip. Vercel overwrites both and does not
     forward addresses from outside (vercel.com/docs/headers/request-headers).
   - Own reverse proxy (nginx, Caddy, a CDN): TRUSTED_PROXY_HOPS=<how many proxies append to X-Forwarded-For>. The entry
     that many places from the end is the address the outermost trusted proxy saw; everything before it is the
     visitor's own text.
   - Neither (a bare `next start`): no header is trusted, as Next.js keeps a client-sent X-Forwarded-For as it is. Every
     request then shares one bucket (SHARED_IP_KEY) and the server log says so once.
   No imports but server-only and no TypeScript-only syntax: tests/unit runs this file in plain Node. */

export type IpTrust = { vercel: boolean; proxyHops: number };

export const SHARED_IP_KEY = 'shared';

const MAX_HOPS = 10;

export function readIpTrust(env: Record<string, string | undefined> = process.env): IpTrust {
  const hops = Number(env.TRUSTED_PROXY_HOPS?.trim() || 0);
  return { vercel: env.VERCEL === '1', proxyHops: Number.isInteger(hops) && hops > 0 && hops <= MAX_HOPS ? hops : 0 };
}

export const trustsProxyHeaders = (trust: IpTrust) => trust.vercel || trust.proxyHops > 0;

const list = (value: string | null) => (value ?? '').split(',').map(s => s.trim()).filter(Boolean);

export function clientIp(headers: Headers, trust: IpTrust): string {
  let ip: string | undefined;
  if (trust.vercel) ip = list(headers.get('x-vercel-forwarded-for'))[0] || list(headers.get('x-real-ip'))[0];
  else if (trust.proxyHops > 0) {
    const hops = list(headers.get('x-forwarded-for'));
    ip = hops[hops.length - trust.proxyHops];
  }
  return (ip || SHARED_IP_KEY).slice(0, 64);
}
