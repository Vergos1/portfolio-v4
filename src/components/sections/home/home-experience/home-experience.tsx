import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function HomeExperience() {
  const t = await getTranslations('home');
  const html = (k: string) => ({ __html: t.raw(k) as string });
  return (
    <section className="exp" id="exp" aria-labelledby="ex-h">
        <div className="sh"><div className="no">04</div><h2 id="ex-h"><CutTitle plain={t('exA')} cut={t('exB')} seed={61} /></h2><p className="lead">{t('exLead')}</p></div>
        {[['2026 —', 'e1', ' now'], ['2025–26', 'e2', ''], ['2024–25', 'e3', ''], ['2023–24', 'e4', '']].map(([yr, k, now]) => (
          <div key={k} className={`row${now}`}>
            <div className="yr">{yr}</div>
            <div className="where"><b>{t(k)}</b><span>{t(`${k}s`)}</span></div>
            <div className="what"><span>{t(`${k}t`)}</span></div>
            <div className="seal"><i dangerouslySetInnerHTML={html(`${k}y`)} /></div>
          </div>
        ))}
      </section>
  );
}
