import type { Metadata } from 'next';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { pageMeta, jsonLd, personLd, profilePageLd } from '@/config';
import { ZineEffects } from '@/components/layout';
import { AboutMotion, AboutCta, AboutHead, AboutIntro, AboutRules, AboutStack, AboutTake, AboutTimeline } from '@/components/sections/about';
import '@/styles/pages/about.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'about' });
  return pageMeta({ locale, path: '/about', title: t('title'), description: t('desc') });
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  const tc = await getTranslations('common');
  const profile = profilePageLd(locale, '/about', personLd(locale, { name: tc('person.name'), jobTitle: tc('person.jobTitle'), city: tc('person.city') }));

  return (
    <main id="main" className="pg-about" data-press-kind="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(profile)} />
      <AboutHead />

      <AboutIntro locale={locale} />

      <AboutTimeline />

      <AboutRules />

      <AboutTake />

      <AboutStack />

      <AboutCta />

      <AboutMotion />
      <ZineEffects />
    </main>
  );
}
