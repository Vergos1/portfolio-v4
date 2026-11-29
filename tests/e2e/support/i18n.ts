/* Locale contract of the site: Ukrainian at the root, English under /en.
   Texts come from the real message files, so tests assert what a visitor reads. */
import type { Locale } from '@/i18n/routing';
import uk from '../../../messages/uk.json';
import en from '../../../messages/en.json';

export type { Locale };

/** Every site language, default first. */
export const LOCALES = ['uk', 'en'] as const satisfies readonly Locale[];
export const DEFAULT_LOCALE: Locale = 'uk';

/** Translations per locale: MESSAGES.en.common.memesOn → 'Cats: on'. */
export const MESSAGES = { uk, en } as const satisfies Record<Locale, typeof uk>;

/**
 * URL path of a route in a locale.
 * path('uk') → '/', path('en') → '/en', path('uk', '/works') → '/works', path('en', '/works') → '/en/works',
 * path('en', '/#works') → '/en#works'.
 */
export function path(locale: Locale, route = '/'): string {
  const r = route.startsWith('/') ? route : `/${route}`;
  if (locale === DEFAULT_LOCALE) return r;
  return /^\/(?=[?#]|$)/.test(r) ? `/${locale}${r.slice(1)}` : `/${locale}${r}`;
}

/** Escape text for use inside a RegExp. */
export const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
