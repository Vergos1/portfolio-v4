import type { Locale } from '@/i18n/routing';
import uk from '../../../messages/uk.json';
import en from '../../../messages/en.json';

export type { Locale };

export const LOCALES = ['uk', 'en'] as const satisfies readonly Locale[];
export const DEFAULT_LOCALE: Locale = 'uk';

export const MESSAGES = { uk, en } as const satisfies Record<Locale, typeof uk>;

export function path(locale: Locale, route = '/'): string {
  const r = route.startsWith('/') ? route : `/${route}`;
  if (locale === DEFAULT_LOCALE) return r;
  return /^\/(?=[?#]|$)/.test(r) ? `/${locale}${r.slice(1)}` : `/${locale}${r}`;
}

export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
