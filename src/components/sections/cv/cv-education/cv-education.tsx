import { getTranslations } from 'next-intl/server';
import type { CvEdu } from '@/types';

export async function CvEducation() {
  const t = await getTranslations('cv');
  const raw = <T,>(k: string) => t.raw(k) as T;
  const html = (s: string) => ({ __html: s });
  return (
    <section className="cvrow" aria-labelledby="h-ed"><h2 id="h-ed">{t('sEd')}</h2><div className="body">
        <div className="edu" id="edu">
          {raw<CvEdu[]>('edu').map(([y, d], i) => <div key={i}><span className="y">{y}</span><span dangerouslySetInnerHTML={html(d)} /></div>)}
        </div>
      </div><span className="rule" aria-hidden="true" /></section>
  );
}
