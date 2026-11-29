import 'server-only';
import { SITE_URL } from '@/config';
import { readIpTrust, trustsProxyHeaders } from './client-ip';

const requestHost = (req: Request) => {
  const forwarded = trustsProxyHeaders(readIpTrust()) ? req.headers.get('x-forwarded-host') : null;
  return (forwarded ?? req.headers.get('host') ?? '').split(',')[0].trim().toLowerCase();
};

const hostOf = (url: string | null) => {
  if (!url) return null;
  try { return new URL(url).host.toLowerCase(); } catch { return null; }
};

/**
 * Same origin only. The browser's Origin header (or, without it, the Referer) must name this very host or the public
 * site; a request that carries neither is refused too. Fetch metadata, when sent, must not say cross-site.
 */
export function isSameOrigin(req: Request): boolean {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const from = hostOf(req.headers.get('origin')) ?? hostOf(req.headers.get('referer'));
  if (!from) return false;
  return from === requestHost(req) || from === new URL(SITE_URL).host;
}

export function isNotCrossSite(req: Request): boolean {
  const site = req.headers.get('sec-fetch-site');
  return !site || site === 'same-origin' || site === 'none';
}

export const isJson = (req: Request) => /^application\/json\s*(;|$)/i.test(req.headers.get('content-type') ?? '');

export type BodyResult = { ok: true; json: unknown } | { ok: false; reason: 'too-large' | 'bad-json' };

export async function readJsonBody(req: Request, maxBytes: number): Promise<BodyResult> {
  const declared = Number(req.headers.get('content-length') ?? NaN);
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false, reason: 'too-large' };
  if (!req.body) return { ok: false, reason: 'bad-json' };
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) { await reader.cancel(); return { ok: false, reason: 'too-large' }; }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { bytes.set(c, at); at += c.byteLength; }
  try {
    return { ok: true, json: JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as unknown };
  } catch {
    return { ok: false, reason: 'bad-json' };
  }
}
