import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function HomeProcess() {
  const t = await getTranslations('home');
  return (
    <section className="how" id="how" aria-labelledby="hw-h">
        <div className="sh"><div className="no">05</div><h2 id="hw-h"><CutTitle plain={t('hwA')} cut={t('hwB')} seed={66} /></h2><p className="lead">{t('hwLead')}</p></div>
        <div className="steps" id="steps">
          <svg aria-hidden="true"><path d="" /></svg>
          {[1, 2, 3, 4].map(n => <div className="stp" key={n}><div className="n">{n}</div><h3>{t(`s${n}`)}</h3><p>{t(`s${n}t`)}</p></div>)}
        </div>
      </section>
  );
}
