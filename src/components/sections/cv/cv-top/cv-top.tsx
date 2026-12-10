import { getTranslations } from 'next-intl/server';
import { Fragment } from 'react';
import { Link } from '@/i18n/navigation';
import { contact } from '@/config';

export async function CvTop() {
  const t = await getTranslations('cv');
  return (
    <>
      <section className="cvtop" aria-label={t('topLabel')}>
        <div><span className="k">{t('k1')}</span><span className="v">{t('v1')}</span></div>
        <div><span className="k">{t('k2')}</span><span className="v">{t('v2')}</span></div>
        <div><span className="k">{t('k3')}</span><span className="v on">{t('v3')}</span></div>
        <div><span className="k">{t('k4')}</span><span className="v">
          <a href={contact('c-mail').href} data-print={contact('c-mail').value}>{contact('c-mail').value}</a><br />
          {(['c-dj', 'c-gh', 'c-tg'] as const).map((id, i) => {
            const c = contact(id);
            return <Fragment key={id}>{i > 0 && <span className="sep">, </span>}<a href={c.href} data-print={c.value}>{c.label}</a></Fragment>;
          })}
        </span></div>
      </section>
      <div className="acts">
        <button className="btn k" type="button" id="pdf" data-track="cv_print" aria-controls="pdfnote" aria-expanded="false">{t('pdf')}</button>
        <Link className="btn p" href="/contact">{t('write')}</Link>
        <Link className="lnk" href="/works">{t('allWorksCv')}</Link>
        <p className="pdfnote" id="pdfnote" hidden>{t('pdfNote')}</p>
      </div>
    </>
  );
}
