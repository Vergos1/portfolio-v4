import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function HomeHandover() {
  const t = await getTranslations('home');
  return (
    <section className="handover" id="handover" aria-labelledby="ho-h">
        <div className="sh"><div className="no">06</div><h2 id="ho-h"><CutTitle plain={t('hoA')} cut={t('hoB')} seed={74} /></h2><p className="lead">{t('hoLead')}</p></div>
        <div className="give" id="give">
          <div className="gv w2"><span className="tm">{t('g1m')}</span><h3>{t('g1')}</h3><p>{t('g1t')}</p><span className="big">100%<small>{t('g1s')}</small></span></div>
          {(['g2', 'g3', 'g4', 'g5'] as const).map((k, i) => (
            <div key={k} className={['gv', i < 2 ? 'w2' : 'w3', i === 0 ? 'l' : i === 1 ? 'k' : ''].filter(Boolean).join(' ')}>
              <span className="tm">{t(`${k}m`)}</span><h3>{t(k)}</h3><p>{t(`${k}t`)}</p><span className="big"><span>{t(`${k}b`)}</span><small>{t(`${k}s`)}</small></span>
            </div>
          ))}
        </div>
        <div className="give-note"><p>{t('goNote')}</p><span className="mono">{t('goHint')}</span></div>
      </section>
  );
}
