import { cleanEmail, cleanMessage, cleanName, emailOk, messageOk, nameOk } from '@/constants';
import type { BriefBudget, BriefField, BriefNeed, BriefPage, BriefPayload, BriefWhen } from '@/types';

export const FIELDS: readonly BriefField[] = ['name', 'email', 'msg'];
export const INPUT_NAME: Record<BriefField, string> = { name: 'name', email: 'email', msg: 'message' };
export const ERROR_KEY: Record<BriefField, string> = { name: 'errName', email: 'errMail', msg: 'errMsg' };

const OK: Record<BriefField, (raw: string) => boolean> = {
  name: raw => nameOk(cleanName(raw)),
  email: raw => emailOk(cleanEmail(raw)),
  msg: raw => messageOk(cleanMessage(raw)),
};

export const inputOf = (form: HTMLFormElement, k: BriefField) =>
  form.elements.namedItem(INPUT_NAME[k]) as HTMLInputElement | HTMLTextAreaElement | null;

export const fieldOk = (form: HTMLFormElement, k: BriefField) => OK[k](inputOf(form, k)?.value ?? '');

export const fieldOf = (target: EventTarget | null): BriefField | null => {
  const name = (target as HTMLInputElement | null)?.name;
  return (FIELDS as BriefField[]).find(k => INPUT_NAME[k] === name) ?? null;
};

export function readBrief(form: HTMLFormElement, page: BriefPage, locale: 'uk' | 'en'): Omit<BriefPayload, 'altcha'> {
  const data = new FormData(form);
  const text = (k: string) => String(data.get(k) ?? '');
  const body: Omit<BriefPayload, 'altcha'> = {
    name: text('name'), email: text('email'), message: text('message'),
    need: data.getAll('need').map(String) as BriefNeed[],
    page, locale, company_site: text('company_site'),
  };
  if (page === 'contact') {
    body.budget = text('budget') as BriefBudget;
    body.when = text('when') as BriefWhen;
  }
  return body;
}
