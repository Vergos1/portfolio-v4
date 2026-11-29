import { BRIEF_LIMITS } from './brief';

/* The brief's field rules as pure functions, the same in the browser and on the server (src/server/brief.schema.ts).
   Cleaning never refuses characters: it removes invisible control and direction-override characters, normalises
   Unicode (NFC) and spaces. Checks only look at length and, for email, at the overall shape. */

/** C0/C1 control characters except tab and line feed, and bidi overrides/isolates (they can disguise text). */
const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/g;
const visible = (s: string) => [...s.replace(/\s+/g, '')].length;

export const cleanName = (s: string) => s.normalize('NFC').replace(/[\t\r\n]/g, ' ').replace(CONTROL, '').replace(/\s+/g, ' ').trim();

export const cleanEmail = (s: string) => s.replace(CONTROL, '').trim();

export const cleanMessage = (s: string) => s.normalize('NFC').replace(/\r\n?/g, '\n').replace(CONTROL, '').trim();

export const nameOk = (clean: string) => visible(clean) >= BRIEF_LIMITS.name.min && clean.length <= BRIEF_LIMITS.name.max;

/**
 * A pragmatic email check, not RFC 5322: one @, a local part of 1–64 characters, a domain with a dot that neither starts
 * nor ends with one and has no empty labels, no spaces anywhere, 254 characters at most.
 */
export function emailOk(clean: string): boolean {
  if (clean.length > BRIEF_LIMITS.email.max || /\s/.test(clean)) return false;
  const at = clean.indexOf('@');
  if (at < 1 || at !== clean.lastIndexOf('@')) return false;
  const local = clean.slice(0, at), domain = clean.slice(at + 1);
  if (local.length > BRIEF_LIMITS.email.local) return false;
  return domain.includes('.') && domain.split('.').every(label => label.length > 0);
}

export const messageOk = (clean: string) => visible(clean) >= BRIEF_LIMITS.message.min && clean.length <= BRIEF_LIMITS.message.max;
