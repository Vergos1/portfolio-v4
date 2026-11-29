import 'server-only';
import { TIME_ZONE } from '@/config';
import { BRIEF_NEEDS_FULL } from '@/constants';
import type { Brief } from '@/types';
import uk from '../../messages/uk.json';

export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const f = uk.formFull as Record<string, string>;
const NEED_LABEL = new Map(BRIEF_NEEDS_FULL.map(([key, value]) => [value, f[key]]));

const pagePath = (b: Brief) => `${b.locale === 'en' ? '/en' : ''}${b.page === 'contact' ? '/contact' : ''}` || '/';

const kyivTime = (d: Date) =>
  new Intl.DateTimeFormat('uk-UA', { timeZone: TIME_ZONE, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);

export function briefMessage(b: Brief, now = new Date()): string {
  const line = (label: string, value: string) => `<b>${escapeHtml(label)}:</b> ${escapeHtml(value)}`;
  return [
    '<b>Нова анкета з сайту</b>',
    '',
    line('Ім’я', b.name),
    line('Пошта', b.email),
    line('Що потрібно', b.need.map(n => NEED_LABEL.get(n) ?? n).join(', ') || '—'),
    ...(b.budget ? [line(f.fBud, f[b.budget])] : []),
    ...(b.when ? [line(f.fWhen, f[b.when])] : []),
    '<b>Про задачу:</b>',
    escapeHtml(b.message),
    '',
    `<i>${escapeHtml(`Сторінка ${pagePath(b)} · мова ${b.locale} · ${kyivTime(now)} (Київ)`)}</i>`,
  ].join('\n');
}
