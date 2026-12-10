import type { Locale } from '@/i18n/routing';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { IMG_W, IMG_H } from '@/constants';
import { Cut } from '@/components/ui';

const COVERS_TRAIL = ['tesma', 'polaris', 'zerno', 'arena', 'orthogon', 'bot', 'kvarta', 'seasons'].map(s => `/img/cover-${s}.jpg`).join(',');

export async function HomeHero({ locale }: { locale: Locale }) {
  const t = await getTranslations('home');
  return (
    <section className="hero" id="hero" aria-labelledby="h1" data-drag-area="" data-slap="">
        <div className="meta mono"><span>{t('m1')}</span><span>{t('m2')}</span><span>{t('m3')}</span><span>{t('m4')}</span></div>
        <div className="trail" id="trail" aria-hidden="true" data-src={COVERS_TRAIL} />
        <div className="main">
          <h1 className="mix" id="h1">
            {/* the visible solid words stay real text; the hidden copy carries only the rest of the sentence,
                so screen readers and search engines get the headline exactly once */}
            <span className="solid">{t('h1a')}</span>
            <span className="sr">{t('h1Label').startsWith(t('h1a')) ? t('h1Label').slice(t('h1a').length) : ` ${t('h1Label')}`}</span>
            <Cut text={t('h1b')} seed={7} tilt={6} hidden />
          </h1>
          <div className="sub">
            <p>{t('heroP')}</p>
            <span className="hint">{t('heroHint')}</span>
          </div>
        </div>
        <div className="side">
          <figure className="taped" style={{ margin: 0 }}>
            <span className="tape" aria-hidden="true" />
            <Image src="/img/cover-tesma.jpg" width={IMG_W} height={IMG_H} loading="eager" fetchPriority="high" sizes="(max-width: 900px) 200px, 330px"
              alt={locale === 'en' ? 'The Tesma shop on a laptop and a phone' : 'Магазин «Тесьма» на ноутбуці й телефоні'} />
            <figcaption className="cap">{t('capHero')}</figcaption>
          </figure>
          <Link className="ringbtn" href="/contact" aria-label={t('ringLabel')}>
            <b>{t('ringBtn')}</b>{' '}
            <svg viewBox="0 0 170 170" aria-hidden="true" className="ring"><defs><path id="rp1" d="M85,85 m-70,0 a70,70 0 1,1 140,0 a70,70 0 1,1 -140,0" /></defs><text><textPath href="#rp1" textLength="428" lengthAdjust="spacing">{t('ring')}</textPath></text></svg>
          </Link>
        </div>
        <div className="stickers" id="stickers">
          <div className="stk round city" style={{ left: '58%', top: '56%' }} data-rot="-12">{t('stCity')}</div>
          <div className="stk tag l" style={{ left: '55%', bottom: 130 }} data-rot="-6">{t('stReply')}</div>
        </div>
      </section>
  );
}
