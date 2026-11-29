import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';

/**
 * Request header the proxy fills with the address a visitor asked for (/en/works/nope). The global 404
 * (app/global-not-found.tsx) renders without a route, so this is how it knows a missing case from any other address.
 */
export const PATHNAME_HEADER = 'x-site-pathname';

const CASE_ROUTE = /^\/works\/([^/]+)\/?$/;

export function localeOfPath(pathname: string): (typeof routing.locales)[number] {
  const first = pathname.split('/')[1] ?? '';
  return hasLocale(routing.locales, first) ? first : routing.defaultLocale;
}

export function routeOf(pathname: string): string {
  const [, first = '', ...rest] = pathname.split('/');
  return hasLocale(routing.locales, first) ? `/${rest.join('/')}` : pathname;
}

export const caseSlugOf = (route: string): string | null => CASE_ROUTE.exec(route)?.[1] ?? null;

/**
 * An address no route answers, in a locale: where the proxy sends an address that must be a 404 although a route
 * pattern matches it (an unknown case slug). A valid locale keeps [locale] matched, and a segment starting with «_»
 * can never be a route (private folder), so Next.js renders the global 404 with HTTP 404 for pages and RSC alike.
 */
export const unroutedPath = (locale: string) => `/${locale}/_missing`;
