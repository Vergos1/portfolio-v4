import { getTranslations } from 'next-intl/server';

export async function CvLanguages() {
  const t = await getTranslations('cv');
  const html = (s: string) => ({ __html: s });
  return (
    <section className="cvrow" aria-labelledby="h-la"><h2 id="h-la">{t('sLa')}</h2><div className="body">
        <div className="langs"><span dangerouslySetInnerHTML={html(t.raw('la1') as string)} /><span dangerouslySetInnerHTML={html(t.raw('la2') as string)} /></div>
      </div><span className="rule" aria-hidden="true" /></section>
  );
}
