import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { CONTACT_EMAIL } from '@/config';
import { Cut, CutTitle } from '@/components/ui';

export async function NotFoundBody() {
  const t = await getTranslations('notFound');
  return (
    <section className="e404" aria-labelledby="ph">
        <div className="msg">
          <span className="code">{t('code')}</span>
          <h1 id="ph"><CutTitle plain={t('hA')} cut={t('hB')} seed={44} /></h1>
          <p>{t('lead')}</p>
          <div className="row">
            <Link className="btn p" href="/">{t('toHome')}</Link>
            <Link className="btn" href="/works">{t('toWorks')}</Link>
            <Link className="btn k" href="/contact">{t('toForm')}</Link>
          </div>
          <p className="hint">{t('hint', { email: CONTACT_EMAIL })}</p>
        </div>
        <div className="stage">
          <span className="ghost" aria-hidden="true">404</span>
          <figure className="meme" style={{ margin: 0 }}>
            <span className="tape" aria-hidden="true" />
            <Image src="/memes/m44.jpg" width={640} height={567} alt={t('memeAlt')} sizes="420px" loading="eager" fetchPriority="high" />
            <figcaption>{t('memeCap')}</figcaption>
          </figure>
          <p className="big404" aria-hidden="true"><Cut text="404" seed={404} tilt={14} hidden /></p>
        </div>
      </section>
  );
}
