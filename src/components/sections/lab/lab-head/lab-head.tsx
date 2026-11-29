import { getTranslations } from 'next-intl/server';
import { Cut } from '@/components/ui';

export async function LabHead() {
  const t = await getTranslations('lab');
  return (
    <section className="pagehead" aria-labelledby="ph">
        <div className="no" aria-hidden="true">{t('no')}</div>
        {/* read as one word («Лабораторія»): the solid part and the cut-out are hidden, one .sr copy says it whole. The solid
            part is drawn by CSS (::before), like the cut-out letters, so search engines read the word once, not «ЛабораторіяЛабо» */}
        <h1 id="ph"><span className="sr">{t('hA') + t('hBLabel')}</span><span aria-hidden="true" className="ha" data-t={t('hA')} /><Cut text={t('hB')} seed={19} hidden /></h1>
        <p className="lead">{t('lead')}</p>
      </section>
  );
}
