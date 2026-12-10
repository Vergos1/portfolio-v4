import { BRIEF_VIAS, cleanContact, cleanMessage, cleanName, contactOk, messageOk, nameOk, parseTelegram } from '@/constants';
import type { BriefBudget, BriefField, BriefNeed, BriefPage, BriefPayload, BriefVia, BriefWhen } from '@/types';

export const FIELDS: readonly BriefField[] = ['name', 'contact', 'msg'];
export const INPUT_NAME: Record<BriefField, string> = { name: 'name', contact: 'contact', msg: 'message' };
export const ERROR_KEY: Record<Exclude<BriefField, 'contact'>, string> = { name: 'errName', msg: 'errMsg' };
export const CONTACT_ERROR_KEY: Record<BriefVia, string> = { email: 'errMail', telegram: 'errTelegram', whatsapp: 'errPhone', other: 'errOther' };
/** The contact field of each way of replying: label, placeholder and what the keyboard should be. */
export const CONTACT_INPUT = {
  email: { label: 'fMail', placeholder: 'fMailPh', type: 'email', inputMode: 'email', autoComplete: 'email' },
  telegram: { label: 'fTelegram', placeholder: 'fTelegramPh', type: 'text', inputMode: 'text', autoComplete: 'off' },
  whatsapp: { label: 'fWhatsapp', placeholder: 'fWhatsappPh', type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  other: { label: 'fOther', placeholder: 'fOtherPh', type: 'text', inputMode: 'text', autoComplete: 'off' },
} as const;

export const viaOf = (form: HTMLFormElement): BriefVia => {
  const value = new FormData(form).get('via');
  return BRIEF_VIAS.find(v => v === value) ?? 'email';
};

let phoneOf: ((raw: string) => string | null) | undefined;
/** The numbering plans, fetched only once a phone number can be asked for; until then the shape alone is checked. */
export const loadPhoneRules = () => import('@/constants/brief.phone').then(m => { phoneOf = m.phoneOf; }, () => {});

function contactFine(via: BriefVia, raw: string): boolean {
  if (!contactOk(via, raw)) return false;
  const clean = cleanContact(raw);
  const phone = via === 'whatsapp' || (via === 'telegram' && 'phone' in (parseTelegram(clean) ?? {}));
  return !phone || !phoneOf || phoneOf(clean) !== null;
}

export const inputOf = (form: HTMLFormElement, k: BriefField) =>
  form.elements.namedItem(INPUT_NAME[k]) as HTMLInputElement | HTMLTextAreaElement | null;

export function fieldOk(form: HTMLFormElement, k: BriefField): boolean {
  const raw = inputOf(form, k)?.value ?? '';
  if (k === 'contact') return contactFine(viaOf(form), raw);
  return k === 'name' ? nameOk(cleanName(raw)) : messageOk(cleanMessage(raw));
}

export const fieldOf = (target: EventTarget | null): BriefField | null => {
  const name = (target as HTMLInputElement | null)?.name;
  return (FIELDS as BriefField[]).find(k => INPUT_NAME[k] === name) ?? null;
};

export function readBrief(form: HTMLFormElement, page: BriefPage, locale: 'uk' | 'en'): Omit<BriefPayload, 'altcha'> {
  const data = new FormData(form);
  const text = (k: string) => String(data.get(k) ?? '');
  const body: Omit<BriefPayload, 'altcha'> = {
    name: text('name'), via: viaOf(form), contact: text('contact'), message: text('message'),
    need: data.getAll('need').map(String) as BriefNeed[],
    page, locale, company_site: text('company_site'),
  };
  if (page === 'contact') {
    body.budget = text('budget') as BriefBudget;
    body.when = text('when') as BriefWhen;
  }
  return body;
}
