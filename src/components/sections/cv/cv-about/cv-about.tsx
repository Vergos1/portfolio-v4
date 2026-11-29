import { getTranslations } from 'next-intl/server';

export async function CvAbout() {
  const t = await getTranslations('cv');
  return (
    <section className="cvrow about" aria-labelledby="h-ab"><h2 id="h-ab">{t('sAb')}</h2><div className="body">
        <p>{t('abP')}</p>
      </div><span className="rule" aria-hidden="true" /></section>
  );
}
