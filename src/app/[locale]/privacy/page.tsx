import type { Metadata } from 'next';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { pageMeta } from '@/config';
import { ZineEffects } from '@/components/layout';
import { PrivacyMotion, PrivacyDocument, PrivacyHead } from '@/components/sections/privacy';
import '@/styles/pages/privacy.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'privacy' });
  return pageMeta({ locale, path: '/privacy', title: t('title'), description: t('desc') });
}

export default async function Page() {
  // section bodies are trusted HTML from our own messages; the credits list and mailto links are filled in here

  return (
    <main id="main" className="pg-privacy" data-press-kind="page">
      <PrivacyHead />
      <PrivacyDocument />
      <PrivacyMotion />
      <ZineEffects />
    </main>
  );
}
