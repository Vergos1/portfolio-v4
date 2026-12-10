import 'server-only';
import { SITE_URL, TIME_ZONE } from '@/config';
import { BRIEF_NEEDS_FULL } from '@/constants';
import type { Brief, BriefVia } from '@/types';
import uk from '../../messages/uk.json';

export const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const f = uk.formFull as Record<string, string>;
const NEED_LABEL = new Map(BRIEF_NEEDS_FULL.map(([key, value]) => [value, f[key]]));
const VIA_LABEL: Record<BriefVia, string> = { email: 'Пошта', telegram: 'Telegram', whatsapp: 'WhatsApp', other: 'Інше' };

/** Telegram turns web addresses in a visitor's text into live links: the owner is told before tapping one. */
const LINK = /(https?:\/\/|www\.|t\.me\/|\b[a-z0-9-]+\.(com|net|org|info|biz|xyz|top|click|link|online|site|shop|app|io|me|ru|ua)\b)/i;
/** A longer text folds up in Telegram until tapped. */
const FOLD_FROM = 400;

const pagePath = (b: Brief) => `${b.locale === 'en' ? '/en' : ''}${b.page === 'contact' ? '/contact' : ''}` || '/';

const kyivTime = (d: Date) =>
  new Intl.DateTimeFormat('uk-UA', { timeZone: TIME_ZONE, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(d);

const hashtag = (label: string) => `#${label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '_')}`;

export function briefMessage(b: Brief, now = new Date()): string {
  const needs = b.need.map(n => NEED_LABEL.get(n) ?? n);
  const linked = LINK.test(`${b.name} ${b.message}`) || (b.via === 'other' && LINK.test(b.contact));
  const warnings = [...(linked ? ['⚠️ Є посилання: не відкривай наосліп'] : []), ...(b.oddPhone ? ['⚠️ Перевір номер: такого діапазону немає'] : [])];
  return [
    ...(warnings.length ? [...warnings, ''] : []),
    `<b>${escapeHtml(b.name)}</b>`,
    `${VIA_LABEL[b.via]}: <code>${escapeHtml(b.contact)}</code>`,
    '',
    `🛠 ${escapeHtml(needs.join(', ') || '—')}`,
    ...(b.budget ? [`💰 <b>${escapeHtml(f[b.budget])}</b>`] : []),
    ...(b.when ? [`⏱ ${escapeHtml(f[b.when])}`] : []),
    '',
    `<blockquote${b.message.length > FOLD_FROM ? ' expandable' : ''}>${escapeHtml(b.message)}</blockquote>`,
    ...(needs.length ? [needs.map(hashtag).join(' ')] : []),
    `<i>${escapeHtml([pagePath(b), b.locale.toUpperCase(), kyivTime(now)].join(' · '))}</i>`,
  ].join('\n');
}

/** The picture above the message: the kinds of work asked for, and nothing about the person. */
export const briefCard = (b: Brief) => `${SITE_URL}/api/brief/card${b.need.length ? `?need=${b.need.join(',')}` : ''}`;

/**
 * The «reply» button. The host is always one of ours to choose; what the visitor typed only fills a checked, encoded
 * part of it. «Other» gets no button.
 */
export function replyUrl(b: Brief): string | undefined {
  const hello = b.locale === 'en' ? `Hi ${b.name}, I got your brief on yanchuk.dev. ` : 'Вітаю! Отримав вашу заявку на yanchuk.dev. ';
  const text = encodeURIComponent(hello);
  if (b.via === 'email') {
    const subject = encodeURIComponent(b.locale === 'en' ? 'Your brief on yanchuk.dev' : 'Ваша заявка на yanchuk.dev');
    return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(b.contact)}&su=${subject}&body=${text}`;
  }
  if (b.via === 'telegram') {
    return b.contact.startsWith('@') ? `https://t.me/${encodeURIComponent(b.contact.slice(1))}?text=${text}` : `https://t.me/+${b.contact.replace(/\D/g, '')}?text=${text}`;
  }
  if (b.via === 'whatsapp') return `https://wa.me/${b.contact.replace(/\D/g, '')}?text=${text}`;
  return undefined;
}
