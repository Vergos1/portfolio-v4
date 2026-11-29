import type { Locale } from '@/i18n/routing';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { IMG_W, IMG_H } from '@/constants';
import { PROJECTS } from '@/content/projects';
import { CutTitle } from '@/components/ui';

export async function HomeAbout({ locale }: { locale: Locale }) {
  const t = await getTranslations('home');
  const html = (k: string) => ({ __html: t.raw(k) as string });
  return (
    <section className="about" id="about" aria-labelledby="ab-h">
        <div className="sh"><div className="no">01</div><h2 id="ab-h"><CutTitle plain={t('abA')} cut={t('abB')} seed={21} /></h2><p className="lead">{t('abLead')}</p></div>
        <div className="grid">
          <div className="pic">
            <figure className="taped" style={{ margin: 0 }}><span className="tape l" aria-hidden="true" />
              <Image src="/img/cover-polaris.jpg" width={IMG_W} height={IMG_H} sizes="(max-width: 900px) 90vw, 30vw" alt={locale === 'en' ? 'The Polaris CRM on a laptop and a phone' : 'CRM «Полярис» на ноутбуці й телефоні'} />
              <figcaption className="cap">{t('capAb1')}</figcaption></figure>
            <figure className="taped" style={{ margin: 0 }}><span className="tape r" aria-hidden="true" />
              <Image src="/img/cover-zerno.jpg" width={IMG_W} height={IMG_H} sizes="(max-width: 900px) 90vw, 30vw" alt={locale === 'en' ? 'The Zerno shop on a laptop and a phone' : 'Магазин «Зерно» на ноутбуці й телефоні'} />
              <figcaption className="cap">{t('capAb2')}</figcaption></figure>
          </div>
          <div className="txt">
            <p className="big">{t('ab1')}</p>
            <p dangerouslySetInnerHTML={html('ab2')} />
            <p>{t('ab3')}</p>
            <Link className="lnk" href="/about">{t('aboutMore')}</Link>
          </div>
          <div className="notes">
            <div className="note l"><b>{PROJECTS.length}</b><span>{t('n1', { n: PROJECTS.length })}</span></div>
            <div className="note o"><b>{t('n2b')}</b><span>{t('n2')}</span></div>
            <div className="note"><b>{t('n3b')}</b><span>{t('n3')}</span></div>
          </div>
        </div>
      </section>
  );
}
