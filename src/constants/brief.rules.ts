import isEmail from 'validator/lib/isEmail';
import type { BriefVia } from '@/types';
import { BRIEF_LIMITS } from './brief';

/* The brief's field rules as pure functions, the same in the browser and on the server (src/server/brief.schema.ts).
   Cleaning never refuses characters: it removes invisible control and direction-override characters, normalises
   Unicode (NFC) and spaces. Checks look at length and, for each way of replying, at the shape of the contact. */

/** C0/C1 control characters except tab and line feed, and bidi overrides/isolates (they can disguise text). */
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;
const visible = (s: string) => [...s.replace(/\s+/g, '')].length;

export const cleanName = (s: string) => s.normalize('NFC').replace(/[\t\r\n]/g, ' ').replace(CONTROL, '').replace(/\s+/g, ' ').trim();

export const cleanContact = (s: string) => s.replace(CONTROL, '').trim();

export const cleanMessage = (s: string) => s.normalize('NFC').replace(/\r\n?/g, '\n').replace(CONTROL, '').trim();

export const nameOk = (clean: string) => visible(clean) >= BRIEF_LIMITS.name.min && clean.length <= BRIEF_LIMITS.name.max;

/**
 * validator.js (OWASP: a maintained library, not a home-made pattern), and never a character that would put a second
 * address or markup into the reply: the contact goes into a compose link.
 */
export const emailOk = (clean: string): boolean =>
  clean.length <= BRIEF_LIMITS.email.max && !/[\s,;:<>()[\]\\"?]/.test(clean) && isEmail(clean);

/** A Telegram contact: a username (5–32 of a–z, 0–9, _) with or without «@» or «t.me/», or a phone number. */
export function parseTelegram(clean: string): { username: string } | { phone: string } | null {
  if (/^\+?[\d\s().-]+$/.test(clean)) return phoneShaped(clean) ? { phone: clean } : null;
  const username = clean.replace(/^(https?:\/\/)?t\.me\//i, '').replace(/^@/, '');
  return /^[a-z0-9_]{5,32}$/i.test(username) ? { username } : null;
}

/** Only the shape (E.164 is 15 digits at most); brief.phone knows the numbering plans. */
export const phoneShaped = (clean: string) => {
  const digits = clean.replace(/\D/g, '').length;
  return /^\+?[\d\s().-]+$/.test(clean) && digits >= 8 && digits <= 15;
};

export function contactOk(via: BriefVia, raw: string): boolean {
  const clean = cleanContact(raw);
  if (via === 'email') return emailOk(clean);
  if (via === 'telegram') return parseTelegram(clean) !== null;
  if (via === 'whatsapp') return phoneShaped(clean);
  return visible(clean) >= BRIEF_LIMITS.contact.min && clean.length <= BRIEF_LIMITS.contact.max;
}

export const messageOk = (clean: string) => visible(clean) >= BRIEF_LIMITS.message.min && clean.length <= BRIEF_LIMITS.message.max;
