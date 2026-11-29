import { notFound } from 'next/navigation';
import { hasLocale } from 'next-intl';
import { ogCase, ogCaseAlt, ogEntry } from '@/components/og';
import { projectFor } from '@/content/projects';
import { routing, type Locale } from '@/i18n/routing';

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export async function generateImageMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const p = hasLocale(routing.locales, locale) ? projectFor(locale, slug) : undefined;
  return p ? ogEntry(await ogCaseAlt(locale, p)) : [];
}

export default async function Image({ params }: Props) {
  const { locale, slug } = await params;
  const p = hasLocale(routing.locales, locale) ? projectFor(locale, slug) : undefined;
  if (!p) notFound();
  return ogCase(locale, p);
}
