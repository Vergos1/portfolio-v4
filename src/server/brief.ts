import 'server-only';
import { createHmac } from 'node:crypto';
import { BRIEF_MAX_BODY_BYTES } from '@/constants';
import { issueChallenge, verifyAltcha } from './brief.altcha';
import { readBriefEnv } from './brief.env';
import { briefCard, briefMessage, replyUrl } from './brief.message';
import { parseBrief } from './brief.schema';
import { createBriefStores, type BriefStores } from './brief.stores';
import { clientIp, readIpTrust, SHARED_IP_KEY, trustsProxyHeaders } from './client-ip';
import { logInfo, logWarn } from './log';
import type { RateLimitResult } from './rate-limit';
import { isJson, isNotCrossSite, isSameOrigin, readJsonBody } from './request-guard';
import { sendTelegramMessage } from './telegram';

let stores: BriefStores | undefined;
const getStores = () => (stores ??= createBriefStores());

let warnedShared = false;
function visitorKey(req: Request): string {
  const trust = readIpTrust();
  if (!trustsProxyHeaders(trust) && !warnedShared) {
    warnedShared = true;
    logWarn('no trusted proxy: one shared rate limit for every visitor (set TRUSTED_PROXY_HOPS behind a proxy)');
  }
  const ip = clientIp(req.headers, trust);
  if (ip === SHARED_IP_KEY) return ip;
  return createHmac('sha256', process.env.ALTCHA_HMAC_KEY?.trim() || 'brief-rate').update(ip).digest('base64url').slice(0, 22);
}

const NO_STORE = { 'cache-control': 'no-store' };
const reply = (status: number, extra: Record<string, string> = {}) =>
  Response.json({ ok: status === 200 }, { status, headers: { ...NO_STORE, ...extra } });
const tooMany = (r: Extract<RateLimitResult, { ok: false }>) => reply(429, { 'retry-after': String(r.retryAfterSec) });

const reject = (status: number, reason: string, extra?: Record<string, string>) => {
  logWarn('rejected', { status, reason });
  return reply(status, extra);
};

export async function handleBriefChallenge(req: Request): Promise<Response> {
  if (!isNotCrossSite(req)) return reject(403, 'cross-site');
  const env = readBriefEnv();
  if (!env) return reply(503);
  const rate = await getStores().limits.challenge.hit(visitorKey(req));
  if (!rate.ok) { logWarn('rejected', { status: 429, reason: 'rate-challenge' }); return tooMany(rate); }
  return Response.json(await issueChallenge(env.hmacKey), { headers: NO_STORE });
}

export async function handleBriefSubmit(req: Request): Promise<Response> {
  if (!isSameOrigin(req)) return reject(403, 'origin');
  if (!isJson(req)) return reject(415, 'content-type');
  const rate = await getStores().limits.submit.hit(visitorKey(req));
  if (!rate.ok) { logWarn('rejected', { status: 429, reason: 'rate' }); return tooMany(rate); }

  const body = await readJsonBody(req, BRIEF_MAX_BODY_BYTES);
  if (!body.ok) return reject(body.reason === 'too-large' ? 413 : 400, body.reason);
  const parsed = parseBrief(body.json);
  if (!parsed) return reject(400, 'schema');
  // a bot filled the hidden field: pretend all is well, send nothing
  if (parsed.honeypot) { logInfo('dropped', { reason: 'honeypot' }); return reply(200); }

  const env = readBriefEnv();
  if (!env) return reply(503);
  let altcha;
  try {
    altcha = await verifyAltcha(env.hmacKey, parsed.altcha, getStores().used);
  } catch {
    return reject(503, 'replay-store'); // the shared store did not answer: a challenge is never taken on trust
  }
  if (altcha !== 'ok') return reject(400, `altcha-${altcha}`);

  if (env.transport === 'console') {
    console.info(`[brief] dev mode, not sent to Telegram:\n${briefMessage(parsed.brief)}`);
    return reply(200);
  }
  const sent = await sendTelegramMessage({ api: env.telegramApi, token: env.botToken, chatId: env.chatId }, briefMessage(parsed.brief), briefCard(parsed.brief), replyUrl(parsed.brief));
  if (!sent) return reply(502);
  logInfo('sent', { page: parsed.brief.page, locale: parsed.brief.locale });
  return reply(200);
}
