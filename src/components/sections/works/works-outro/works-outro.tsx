import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Cut } from '@/components/ui';

export async function WorksOutro() {
  const t = await getTranslations('works');
  return (
    <section className="wcta" aria-labelledby="cta-h">
        <div className="q">
          <h2 id="cta-h"><span>{t('ctaA')}</span> <Cut text={t('ctaB')} seed={71} /></h2>
          <p>{t('ctaP')}</p>
        </div>
        <div className="a">
          <p>{t('ctaSide')}</p>
          <div className="row"><Link className="btn k" href="/contact">{t('ctaBtn')}</Link><Link className="lnk" href="/cv">{t('ctaCv')}</Link></div>
        </div>
      </section>
  );
}
