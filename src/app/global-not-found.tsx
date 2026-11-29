import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { routing, type Locale } from '@/i18n/routing';
import { PATHNAME_HEADER, caseSlugOf, routeOf } from '@/config';
import { SiteDocument, ZineEffects } from '@/components/layout';
import { CaseMissing } from '@/components/sections/case';
import { NotFoundBody, NotFoundMotion } from '@/components/sections/not-found';
import '@/styles/globals.css';
import '@/styles/pages/not-found.css';
import '@/styles/pages/case.css';

async function isCaseAddress(): Promise<boolean> {
  const pathname = (await headers()).get(PATHNAME_HEADER);
  return pathname !== null && caseSlugOf(routeOf(pathname)) !== null;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations((await isCaseAddress()) ? 'case' : 'notFound');
  return { title: t('title'), description: t('desc') };
}

export default async function GlobalNotFound() {
  const requested = await getLocale();
  const locale: Locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  return (
    <SiteDocument locale={locale}>
      {(await isCaseAddress()) ? (
        <main id="main" className="pg-case" data-press-kind="404">
          <CaseMissing />
          <ZineEffects />
        </main>
      ) : (
        <main id="main" className="pg-404" data-press-kind="404">
          <span className="no-balls" hidden />
          <NotFoundBody />
          <NotFoundMotion />
          <ZineEffects />
        </main>
      )}
    </SiteDocument>
  );
}
