import { getTranslations } from 'next-intl/server';
import { Cut } from '@/components/ui';

export async function HomePrices() {
  const t = await getTranslations('home');
  return (
    <section className="prices" id="prices" aria-labelledby="pr-h">
        <div className="sh"><div className="no">07</div><h2 id="pr-h"><Cut text={t('prB')} seed={71} /></h2><p className="lead">{t('prLead')}</p></div>
        <div className="rack" id="rack">
          {['', 'o', 'k', 'l', ''].map((tone, i) => (
            <div key={i} className={['ptag', tone].filter(Boolean).join(' ')}>
              <span className="tm">{t(`t${i + 1}m`)}</span><h3>{t(`t${i + 1}`)}</h3><p>{t(`t${i + 1}t`)}</p><span className="pr">{t(`t${i + 1}p`)}</span>
            </div>
          ))}
        </div>
        <div className="terms"><p>{t('terms')}</p><span className="mono">{t('termsHint')}</span></div>
      </section>
  );
}
