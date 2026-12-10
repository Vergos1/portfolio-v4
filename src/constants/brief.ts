import type { BriefBudget, BriefNeed, BriefVia, BriefWhen } from '@/types';

export const BRIEF_API = { submit: '/api/brief', challenge: '/api/brief/challenge' } as const;

/**
 * Field limits. `max` counts UTF-16 code units, exactly as the browser's maxlength does; `min` counts visible characters
 * (letters, digits, signs: no spaces). Names: one free-text field, nothing but control characters is ever refused.
 */
export const BRIEF_LIMITS = {
  name: { min: 2, max: 100 },
  email: { max: 254, local: 64 },
  /** The contact when it is not an email. */
  contact: { min: 3, max: 100 },
  message: { min: 20, max: 3000, countFrom: 2700 },
  /** The honeypot: generous, a bot's junk must not turn into a 400 that tells it something. */
  honeypot: { max: 500 },
  altcha: { max: 4000 },
} as const;

/** Largest accepted request body, bytes: the longest brief in Cyrillic (3 bytes a letter) plus JSON and ALTCHA. */
export const BRIEF_MAX_BODY_BYTES = 16 * 1024;

export const BRIEF_NEEDS_HOME: readonly (readonly [key: string, value: BriefNeed])[] = [['c1', 'site'], ['c2', 'app'], ['c3', 'motion'], ['c4', 'bot']];
export const BRIEF_NEEDS_FULL: readonly (readonly [key: string, value: BriefNeed])[] = [
  ['c1', 'site'], ['c2', 'shop'], ['c3', 'app'], ['c4', 'motion'], ['c5', 'bot'], ['c6', 'audit'],
];
export const BRIEF_NEED_VALUES: readonly BriefNeed[] = BRIEF_NEEDS_FULL.map(([, v]) => v);
export const BRIEF_VIAS: readonly BriefVia[] = ['email', 'telegram', 'whatsapp', 'other'];
export const BRIEF_BUDGETS: readonly BriefBudget[] = ['b0', 'b1', 'b2', 'b3'];
export const BRIEF_WHENS: readonly BriefWhen[] = ['w0', 'w1', 'w2'];

/**
 * ALTCHA proof of work (altcha-lib v2). PBKDF2/SHA-256 with 1 000 rounds and a secret counter of 2 000–5 000: about
 * a second of work in one thread, well under a second with the widget's workers on a laptop, a second or two on a phone.
 * The widget starts on the first focus in the form, so a visitor never waits for it. Server-side checks are one HMAC.
 */
export const BRIEF_POW = {
  algorithm: 'PBKDF2/SHA-256',
  cost: 1000,
  counterMin: 2000,
  counterMax: 5000,
  workers: 2,
  ttlMs: 5 * 60_000,
} as const;

/** The fastest a person fills the brief: from the moment the challenge was issued (signed) to the POST. */
export const BRIEF_MIN_FILL_MS = 3000;

export const BRIEF_RATE = {
  submit: { limit: 5, windowMs: 10 * 60_000 },
  challenge: { limit: 30, windowMs: 10 * 60_000 },
} as const;

export const TELEGRAM_TIMEOUT_MS = 8000;
export const BRIEF_SEND_TIMEOUT_MS = 20_000;
