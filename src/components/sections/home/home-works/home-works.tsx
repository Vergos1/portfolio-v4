import type { Locale } from '@/i18n/routing';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { projectsFor } from '@/content/projects';
import { CutTitle } from '@/components/ui';
import { BookFace } from '../book-face';

export async function HomeWorks({ locale }: { locale: Locale }) {
  const t = await getTranslations('home');
  const P = projectsFor(locale);
  // the first project is the left page of the open book, the rest go two to a sheet; a lone one gets the «all works» page
  const sheets = Math.ceil((P.length - 1) / 2);
  return (
    <section className="works" id="works" aria-labelledby="wk-h">
        <div className="sh"><div className="no">03</div><h2 id="wk-h"><CutTitle plain={t('wkA')} cut={t('wkB')} seed={44} /></h2><p className="lead">{t('wkLead')}</p></div>
        <div className="stage" id="stage">
          <div className="book" id="book">
            <BookFace p={P[0]} side="left" i={0} />
            {Array.from({ length: sheets }, (_, s) => {
              const a = P[1 + s * 2], b = P[2 + s * 2];
              return (
                <div className="sheet" key={s}>
                  <BookFace p={a} side="right" i={1 + s * 2} extra="face front" />
                  {b ? <BookFace p={b} side="left" i={2 + s * 2} extra="face back" /> : (
                    <article className="face back pg left end2"><b>{t('end')}</b><p>{t('endT')}</p>
                      <Link className="lnk lnk-inv" href="/works">{t('endLink')}</Link><span className="folio">{P.length + 3}</span></article>
                  )}
                </div>
              );
            })}
            {/* the end page comes last, as it is read (Tab, screen readers); the sheets lie over it (z-index) */}
            <article className="pg right end"><h3>{t('p9')}</h3><p>{t('p9t')}</p><Link className="btn" href="/contact">{t('fillForm')}</Link><span className="folio">{P.length + 4}</span></article>
          </div>
          <div className="prog" id="prog" aria-hidden="true">{Array.from({ length: sheets + 1 }, (_, k) => <i key={k} className={k === 0 ? 'on' : undefined} />)}</div>
        </div>
        <div className="wk-more"><Link className="lnk" href="/works">{t('allWorks')}</Link><span className="mono" style={{ fontSize: 12 }}>2023–2026</span></div>
      </section>
  );
}
