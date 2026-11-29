import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['uk', 'en'],
  defaultLocale: 'uk',
  localePrefix: 'as-needed',
  // no Accept-Language redirects: / is always Ukrainian, the УКР/ENG switch is the only way to change language
  localeDetection: false,
  // no NEXT_LOCALE cookie (the privacy page promises no cookies): the address alone says the language.
  // In next-intl 4 localeDetection: false no longer turns the cookie off, only this does.
  localeCookie: false,
  // no hreflang Link header: every page names its language versions in its <head> (config/metadata.ts, on the public
  alternateLinks: false,
});

export type Locale = (typeof routing.locales)[number];

