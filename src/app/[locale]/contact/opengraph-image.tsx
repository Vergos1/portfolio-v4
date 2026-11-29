import { ogEntry, ogPage, ogPageAlt } from '@/components/og';
import type { Locale } from '@/i18n/routing';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateImageMetadata({ params }: Props) {
  const { locale } = await params;
  return ogEntry(await ogPageAlt(locale, 'contact'));
}

export default async function Image({ params }: Props) {
  const { locale } = await params;
  return ogPage(locale, 'contact', '/contact');
}
