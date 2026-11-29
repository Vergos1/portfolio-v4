import type { Metadata } from 'next';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { jsonLd, pageMeta } from '@/config';
import { ZineEffects } from '@/components/layout';
import { ContactMotion, ContactChannels, ContactFaq, ContactHead, ContactNext } from '@/components/sections/contact';
import '@/styles/pages/contact.css';
import type { Faq } from '@/types';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'contact' });
  return pageMeta({ locale, path: '/contact', title: t('title'), description: t('desc') });
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations('contact');
  const faq = t.raw('faq') as Faq[];

  const ld = {
    '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: locale,
    mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.join(' ') } })),
  };

  return (
    <main id="main" className="pg-contact" data-press-kind="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />

      <ContactHead />

      <ContactChannels locale={locale} />

      <ContactNext />

      <ContactFaq />

      <ContactMotion />
      <ZineEffects />
    </main>
  );
}
