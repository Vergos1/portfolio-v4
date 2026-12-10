import type { APIRequestContext } from '@playwright/test';
import { createChallenge, randomInt, solveChallenge, type Challenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { deriveHmacKeySecret } from 'altcha-lib/frameworks/shared';
import { BRIEF_API, BRIEF_MIN_FILL_MS, BRIEF_POW } from '@/constants';
import type { BriefPayload } from '@/types';
import { MOCK_TELEGRAM_URL, TEST_SECRETS } from './brief-env';

const LANES = 4;

async function solve(challenge: Challenge): Promise<string> {
  const controller = new AbortController();
  const lanes = Array.from({ length: LANES }, (_, i) =>
    solveChallenge({ challenge, deriveKey, controller, counterStart: i, counterStep: LANES, timeout: 0 })
      .then(found => { if (!found) throw new Error('no solution in this lane'); return found; }));
  const solution = await Promise.any(lanes).finally(() => controller.abort());
  if (!solution) throw new Error('could not solve the ALTCHA challenge');
  const { counter, derivedKey } = solution;
  return Buffer.from(JSON.stringify({ challenge: { parameters: challenge.parameters, signature: challenge.signature }, solution: { counter, derivedKey } })).toString('base64');
}

export async function solvedPayload(request: APIRequestContext, ip: string): Promise<{ payload: string; receivedAt: number }> {
  const res = await request.get(BRIEF_API.challenge, { headers: { 'x-forwarded-for': ip } });
  if (!res.ok()) throw new Error(`challenge: HTTP ${res.status()}`);
  const receivedAt = Date.now();
  return { payload: await solve(await res.json() as Challenge), receivedAt };
}

export async function forgedPayload({ issuedAt, expiresAt }: { issuedAt: number; expiresAt: number }): Promise<string> {
  const key = TEST_SECRETS.ALTCHA_HMAC_KEY;
  const challenge = await createChallenge({
    algorithm: BRIEF_POW.algorithm, cost: BRIEF_POW.cost, counter: randomInt(BRIEF_POW.counterMin + 500, BRIEF_POW.counterMin),
    deriveKey, expiresAt: new Date(expiresAt), data: { issuedAt },
    hmacSignatureSecret: key, hmacKeySignatureSecret: await deriveHmacKeySecret(key),
  });
  return solve(challenge);
}

export const waitOutFillTime = (receivedAt: number) =>
  new Promise(resolve => setTimeout(resolve, Math.max(0, receivedAt + BRIEF_MIN_FILL_MS + 300 - Date.now())));

export const briefBody = (over: Partial<BriefPayload> = {}): BriefPayload => ({
  name: 'Олена Коваль', via: 'email', contact: 'olena.koval@example.com', message: 'Потрібен лендинг для пекарні до весни, з меню й мапою.',
  need: ['site', 'bot'], page: 'home', locale: 'uk', company_site: '', altcha: '', ...over,
});

export type PostOptions = { ip: string; origin?: string | null; contentType?: string; raw?: string; headers?: Record<string, string> };

export function postBrief(request: APIRequestContext, baseURL: string, body: unknown, o: PostOptions) {
  const headers: Record<string, string> = { 'content-type': o.contentType ?? 'application/json', 'x-forwarded-for': o.ip, ...o.headers };
  if (o.origin !== null) headers.origin = o.origin ?? new URL(baseURL).origin;
  return request.post(BRIEF_API.submit, { headers, data: o.raw ?? JSON.stringify(body) });
}

export type SentMessage = { chat_id: string; text: string; parse_mode?: string; link_preview_options?: { url?: string; show_above_text?: boolean; prefer_large_media?: boolean }; reply_markup?: { inline_keyboard: { text: string; url: string }[][] } };
export const replyOf = (m: SentMessage) => m.reply_markup?.inline_keyboard[0][0].url;

export async function telegramInbox(request: APIRequestContext): Promise<SentMessage[]> {
  const res = await request.get(`${MOCK_TELEGRAM_URL}/__sent`);
  return res.json() as Promise<SentMessage[]>;
}

export const messagesWith = async (request: APIRequestContext, tag: string) => (await telegramInbox(request)).filter(m => m.text.includes(tag));
