import type { Metadata } from 'next';
import type { Locale } from '@/i18n/routing';
import { CASE_TITLE_MAX } from '@/constants';
import { CONTACT_EMAIL, SAME_AS, SITE_HOST, SITE_NAME, SITE_URL } from './site';

export const urlFor = (locale: Locale, path: string) =>
  SITE_URL + (locale === 'en' ? '/en' : '') + (path === '/' ? (locale === 'en' ? '' : '/') : path);

export function pageMeta({ locale, path, title, description, noindex }: {
  locale: Locale; path: string; title: string; description?: string; noindex?: boolean;
}): Metadata {
  return {
    title,
    description,
    alternates: {
      canonical: urlFor(locale, path),
      languages: { uk: urlFor('uk', path), en: urlFor('en', path), 'x-default': urlFor('uk', path) },
    },
    openGraph: {
      type: 'website', url: urlFor(locale, path), title, description,
      locale: locale === 'en' ? 'en_GB' : 'uk_UA', siteName: SITE_NAME[locale],
      // the picture comes from each route's opengraph-image.tsx (drawn at build time, src/components/og)
    },
    twitter: { card: 'summary_large_image', title, description },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });

/* ---------- schema.org: one Person and one WebSite for the whole site ----------
   The same @id on every page lets search engines merge what each page says about the person. None of these give a
   rich result (Google: site name from WebSite; the rest is entity understanding for search and AI answers). */
export const PERSON_ID = `${SITE_URL}/#person`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

type PersonText = { name: string; jobTitle: string; city: string };

/** The site's Person: name, job, city, contacts, own profiles (SAME_AS). `extra` adds page facts (the CV's skills). */
export function personLd(locale: Locale, p: PersonText, extra: Record<string, unknown> = {}) {
  return {
    '@type': 'Person', '@id': PERSON_ID, name: p.name, jobTitle: p.jobTitle, url: urlFor(locale, '/'),
    email: `mailto:${CONTACT_EMAIL}`,
    address: { '@type': 'PostalAddress', addressLocality: p.city, addressCountry: 'UA' },
    knowsLanguage: ['uk', 'en'],
    ...(SAME_AS.length ? { sameAs: SAME_AS } : {}), // only the owner's own profiles (src/config/site.ts)
    ...extra,
  };
}

export const profilePageLd = (locale: Locale, path: string, person: ReturnType<typeof personLd>) => ({
  '@context': 'https://schema.org', '@type': 'ProfilePage', url: urlFor(locale, path), inLanguage: locale, mainEntity: person,
});

/**
 * WebSite, on the home page of the domain root only: Google reads the site name there and nowhere else (not on /en).
 * The English name and the domain are its alternate names.
 */
export const websiteLd = () => ({
  '@context': 'https://schema.org', '@type': 'WebSite', '@id': WEBSITE_ID, url: urlFor('uk', '/'),
  name: SITE_NAME.uk, alternateName: [SITE_NAME.en, SITE_HOST], inLanguage: ['uk', 'en'], publisher: { '@id': PERSON_ID },
});

export function caseTitle(title: string, role: string, name: string): string {
  const t = `${title}: ${role}`, full = `${t} — ${name}`;
  return full.length <= CASE_TITLE_MAX ? full : t;
}
