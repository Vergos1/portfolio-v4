import 'server-only';
import {
  BRIEF_BUDGETS, BRIEF_LIMITS, BRIEF_NEED_VALUES, BRIEF_VIAS, BRIEF_WHENS, cleanContact, cleanMessage, cleanName, contactOk, messageOk, nameOk, parseTelegram,
} from '@/constants';
import { phoneOf } from '@/constants/brief.phone';
import { isValidPhoneNumber } from 'libphonenumber-js/max';
import type { Brief, BriefBudget, BriefNeed, BriefWhen } from '@/types';

export type ParsedBrief = { brief: Brief; honeypot: string; altcha: string };

const KEYS = new Set(['name', 'via', 'contact', 'message', 'need', 'budget', 'when', 'page', 'locale', 'company_site', 'altcha']);
const REQUIRED = ['name', 'via', 'contact', 'message', 'need', 'page', 'locale', 'company_site', 'altcha'];

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): v is T => typeof v === 'string' && (allowed as readonly string[]).includes(v);
const str = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/** One spelling per contact: «@username», or the number in E.164. False: not a number any plan allows. */
function normaliseContact(brief: Brief): boolean {
  const telegram = brief.via === 'telegram' ? parseTelegram(brief.contact) : null;
  if (telegram && 'username' in telegram) { brief.contact = `@${telegram.username}`; return true; }
  if (brief.via !== 'telegram' && brief.via !== 'whatsapp') return true;
  const phone = phoneOf(brief.contact);
  if (!phone) return false;
  brief.contact = phone;
  if (!isValidPhoneNumber(phone)) brief.oddPhone = true;
  return true;
}

export function parseBrief(input: unknown): ParsedBrief | null {
  if (!isObject(input)) return null;
  const keys = Object.keys(input);
  if (keys.some(k => !KEYS.has(k)) || REQUIRED.some(k => !(k in input))) return null;
  const { name, via, contact, message, need, budget, when, page, locale, company_site, altcha } = input;

  // raw lengths: the browser's maxlength allows exactly these; the raw name may carry a few extra spaces
  if (!str(name, BRIEF_LIMITS.name.max * 2) || !str(contact, BRIEF_LIMITS.email.max + 64) || !str(message, BRIEF_LIMITS.message.max * 2)) return null;
  if (!str(company_site, BRIEF_LIMITS.honeypot.max) || !str(altcha, BRIEF_LIMITS.altcha.max) || altcha.length === 0) return null;
  if (!oneOf(via, BRIEF_VIAS)) return null;
  if (!oneOf(page, ['home', 'contact'] as const) || !oneOf(locale, ['uk', 'en'] as const)) return null;

  if (!Array.isArray(need) || need.length > BRIEF_NEED_VALUES.length) return null;
  if (!need.every(v => oneOf(v, BRIEF_NEED_VALUES)) || new Set(need).size !== need.length) return null;
  if (budget !== undefined && !oneOf(budget, BRIEF_BUDGETS)) return null;
  if (when !== undefined && !oneOf(when, BRIEF_WHENS)) return null;
  if (page === 'home' && (budget !== undefined || when !== undefined)) return null;

  const brief: Brief = { name: cleanName(name), via, contact: cleanContact(contact), message: cleanMessage(message), need: need as BriefNeed[], page, locale };
  if (!nameOk(brief.name) || !contactOk(via, brief.contact) || !messageOk(brief.message)) return null;
  if (!normaliseContact(brief)) return null;
  if (budget !== undefined) brief.budget = budget as BriefBudget;
  if (when !== undefined) brief.when = when as BriefWhen;
  return { brief, honeypot: company_site, altcha };
}
