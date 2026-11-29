import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function AboutTimeline() {
  const t = await getTranslations('about');
  const timeline = [
    { yr: '2023', n: 1, label: 'lessonL' }, { yr: '2024', n: 2, label: 'lessonL' },
    { yr: '2025', n: 3, label: 'lessonL' }, { yr: '2026', n: 4, label: 'nowL', now: true },
  ];
  return (
    <section aria-labelledby="tl-h">
        <div className="sh"><div className="no">01</div><h2 id="tl-h"><CutTitle plain={t('tlA')} cut={t('tlB')} seed={27} /></h2><p className="lead">{t('tlLead')}</p></div>
        <div className="tl" id="tl">
          <div className="rail" aria-hidden="true"><i /></div>
          {timeline.map(it => (
            <div className={`it${it.now ? ' now' : ''}`} key={it.yr}>
              <div className="yr">{it.yr}</div>
              <div className="bd"><h3>{t(`t${it.n}h`)}</h3><span className="wh">{t(`t${it.n}w`)}</span><p>{t(`t${it.n}p`)}</p></div>
              <div className={`fail${it.now ? ' win' : ''}`}><b>{t(it.label)}</b><span>{t(`t${it.n}f`)}</span></div>
            </div>
          ))}
        </div>
      </section>
  );
}
