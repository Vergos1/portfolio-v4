import type { Locale } from '@/i18n/routing';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

export async function AboutIntro({ locale }: { locale: Locale }) {
  const t = await getTranslations('about');
  return (
    <section className="ab-intro" aria-label={locale === 'en' ? 'In short' : 'Коротко'}>
        <div className="ab-pic">
          {/* the meme and its placeholder card share one box, so switching the cats never changes its size */}
          <div className="ab-slot">
            <figure className="meme" style={{ margin: 0 }}>
              <span className="tape" aria-hidden="true" />
              <Image src="/memes/m37.jpg" width={640} height={640} alt={t('memeAlt')} sizes="340px" loading="eager" fetchPriority="high" />
              <figcaption>{t('memeCap')}</figcaption>
            </figure>
            <div className="memeph" aria-hidden="true"><span>{t('phTop')}</span><b>{t('phBig')}</b><span>{t('phBot')}</span></div>
          </div>
          <span className="stamp-s" aria-hidden="true">{t('qaStamp')}</span>
        </div>
        <div className="ab-essay">
          <p className="big">{t('essayBig')}</p>
          <p dangerouslySetInnerHTML={{ __html: t.raw('essay1') as string }} />
          <p>{t('essay2')}</p>
          <p>{t('essay3')}</p>
        </div>
      </section>
  );
}
