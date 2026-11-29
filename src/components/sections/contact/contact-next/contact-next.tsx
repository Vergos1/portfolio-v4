import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function ContactNext() {
  const t = await getTranslations('contact');
  return (
    <section aria-labelledby="nx-h">
        <div className="sh"><div className="no">01</div><h2 id="nx-h"><CutTitle plain={t('nxA')} cut={t('nxB')} seed={57} /></h2><p className="lead">{t('nxLead')}</p></div>
        <div className="next" id="next">
          {[1, 2, 3].map(n => <div className="s" key={n}><span className="n">{n}</span><h3>{t(`n${n}h`)}</h3><p>{t(`n${n}`)}</p></div>)}
        </div>
      </section>
  );
}
