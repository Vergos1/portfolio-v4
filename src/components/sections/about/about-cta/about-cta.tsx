import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export async function AboutCta() {
  const t = await getTranslations('about');
  return (
    <section className="cta" aria-labelledby="cta-h">
        <h2 id="cta-h">{t('ctaH')}</h2>
        <div className="go"><p>{t('ctaP')}</p><div className="row"><Link className="btn p" href="/contact">{t('ctaA')}</Link><Link className="btn k" href="/cv">{t('ctaB')}</Link></div></div>
      </section>
  );
}
