import { getTranslations } from 'next-intl/server';
import { Cut } from '@/components/ui';

export async function CvHead() {
  const t = await getTranslations('cv');
  return (
    <section className="pagehead" aria-labelledby="ph">
        <div className="no" aria-hidden="true">CV</div>
        <h1 id="ph"><span>{t('hA')}</span> <Cut text={t('hB')} seed={31} tilt={5} label={t('hBLabel')} /></h1>
        <p className="lead">{t('lead')}</p>
      </section>
  );
}
