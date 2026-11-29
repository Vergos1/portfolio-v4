import { headers } from 'next/headers';
import * as rootParams from 'next/root-params';
import { getRequestConfig } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing } from './routing';
import { PATHNAME_HEADER, localeOfPath } from '@/config';

/* The request locale comes from the [locale] root segment through next/root-params (next-intl 4 with Next 16; it
   replaces setRequestLocale and requestLocale). An explicit locale (getTranslations({ locale })) wins. The global 404
   renders outside [locale] and has no root param: it takes the language of the address the proxy passed on. */
export default getRequestConfig(async ({ locale: explicit }) => {
  let locale = explicit ?? (await rootParams.locale());
  if (!hasLocale(routing.locales, locale)) locale = localeOfPath((await headers()).get(PATHNAME_HEADER) ?? '/');
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: 'Europe/Kyiv',
  };
});
