import 'server-only';
import { createChallenge, randomInt, verifySolution, type Challenge, type Solution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { deriveHmacKeySecret } from 'altcha-lib/frameworks/shared';
import { BRIEF_MIN_FILL_MS, BRIEF_POW } from '@/constants';
import type { ReplayStore } from './replay-store';

const keySecrets = new Map<string, Promise<string>>();
const keySecretFor = (hmacKey: string) => {
  let s = keySecrets.get(hmacKey);
  if (!s) { s = deriveHmacKeySecret(hmacKey); keySecrets.set(hmacKey, s); }
  return s;
};

export async function issueChallenge(hmacKey: string, now = Date.now()): Promise<Challenge> {
  return createChallenge({
    algorithm: BRIEF_POW.algorithm,
    cost: BRIEF_POW.cost,
    counter: randomInt(BRIEF_POW.counterMax, BRIEF_POW.counterMin),
    deriveKey,
    expiresAt: new Date(now + BRIEF_POW.ttlMs),
    data: { issuedAt: now },
    hmacSignatureSecret: hmacKey,
    hmacKeySignatureSecret: await keySecretFor(hmacKey),
  });
}

export type AltchaVerdict = 'ok' | 'malformed' | 'invalid' | 'expired' | 'too-fast' | 'replayed';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function decode(payload: string): { challenge: Challenge; solution: Solution } | null {
  let data: unknown;
  try { data = JSON.parse(Buffer.from(payload, 'base64').toString('utf8')); } catch { return null; }
  if (!isObject(data) || !isObject(data.challenge) || !isObject(data.solution)) return null;
  const { parameters, signature } = data.challenge;
  if (!isObject(parameters) || typeof signature !== 'string') return null;
  const { counter, derivedKey } = data.solution;
  if (typeof counter !== 'number' || typeof derivedKey !== 'string') return null;
  return { challenge: { parameters: parameters as unknown as Challenge['parameters'], signature }, solution: { counter, derivedKey } };
}

export async function verifyAltcha(hmacKey: string, payload: string, used: ReplayStore, now = Date.now()): Promise<AltchaVerdict> {
  const decoded = decode(payload);
  if (!decoded) return 'malformed';
  let result;
  try {
    result = await verifySolution({
      ...decoded,
      deriveKey,
      hmacSignatureSecret: hmacKey,
      hmacKeySignatureSecret: await keySecretFor(hmacKey),
    });
  } catch {
    return 'malformed'; // e.g. an algorithm name altcha-lib refuses
  }
  if (result.expired) return 'expired';
  if (!result.verified) return 'invalid';
  const { parameters, signature } = decoded.challenge;
  // signed by us, so these are ours: still, a challenge without them is not one this server issued
  const issuedAt = parameters.data?.issuedAt;
  if (typeof issuedAt !== 'number' || typeof parameters.expiresAt !== 'number' || !signature) return 'invalid';
  if (now - issuedAt < BRIEF_MIN_FILL_MS) return 'too-fast';
  return (await used.claim(signature, parameters.expiresAt * 1000)) ? 'ok' : 'replayed';
}
