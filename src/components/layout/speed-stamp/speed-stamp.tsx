import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { SPEED_STAMP_MIN } from '@/constants';
import { SPEED } from '@/content/speed';

const NUMBER_LOCALE: Record<Locale, string> = { uk: 'uk-UA', en: 'en-GB' };

export async function SpeedStamp({ locale }: { locale: Locale }) {
  if (SPEED.score < SPEED_STAMP_MIN) return null;
  const t = await getTranslations({ locale, namespace: 'common' });
  const tag = NUMBER_LOCALE[locale];
  const lcp = new Intl.NumberFormat(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(SPEED.lcp);
  const date = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${SPEED.measured}T00:00:00Z`));
  return (
    <a className="speed" href={SPEED.url} target="_blank" rel="noopener noreferrer" data-speed-stamp="">
      <span className="speed-k">{t('speedLead')}</span>{' '}
      <b>{t('speedValue', { score: SPEED.score, lcp })}</b>{' '}
      <span className="speed-d">{t('speedSource', { source: SPEED.source, date })}</span>
      <span className="sr"> {t('speedNewTab')}</span>
    </a>
  );
}
