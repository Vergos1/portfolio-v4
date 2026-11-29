import type { Metadata } from 'next';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { pageMeta, jsonLd, personLd, websiteLd } from '@/config';
import { ZineEffects } from '@/components/layout';
import { HomeIntro, HomeAbout, HomeContact, HomeExperience, HomeHandover, HomeHero, HomePrices, HomeProcess, HomeStack, HomeWorks } from '@/components/sections/home';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'home' });
  return pageMeta({ locale, path: '/', title: t('title'), description: t('desc') });
}

export default async function Home({ params }: Props) {
  const { locale } = await params;
  const tc = await getTranslations('common');

  const person = { '@context': 'https://schema.org', ...personLd(locale, { name: tc('person.name'), jobTitle: tc('person.jobTitle'), city: tc('person.city') }, {
    knowsAbout: ['TypeScript', 'React', 'Next.js', 'Shopify Hydrogen', 'Node.js', 'NestJS', 'GSAP', 'Three.js'],
  }) };

  return (
    <main id="main" data-press-kind="cover">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(person)} />
      {locale === 'uk' && <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(websiteLd())} />}

      <HomeHero locale={locale} />

      <HomeAbout locale={locale} />

      <HomeStack />

      <HomeWorks locale={locale} />

      <HomeExperience />

      <HomeProcess />

      <HomeHandover />

      <HomePrices />

      <HomeContact />

      <HomeIntro />
      <ZineEffects />
    </main>
  );
}
