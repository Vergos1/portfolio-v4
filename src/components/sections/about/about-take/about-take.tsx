import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function AboutTake() {
  const t = await getTranslations('about');
  return (
    <section aria-labelledby="yn-h">
        <div className="sh"><div className="no">03</div><h2 id="yn-h"><CutTitle plain={t('ynA')} cut={t('ynB')} seed={44} /></h2><p className="lead">{t('ynLead')}</p></div>
        <div className="yn" id="yn">
          <div className="y"><h3><i aria-hidden="true">+</i><span>{t('yH')}</span></h3>
            <ul>{[1, 2, 3, 4, 5].map(n => <li key={n} data-m="+">{t(`ok${n}`)}</li>)}</ul></div>
          <div className="n"><h3><i aria-hidden="true">−</i><span>{t('nH')}</span></h3>
            <ul>{[1, 2, 3].map(n => <li key={n} data-m="−">{t(`no${n}`)}</li>)}</ul></div>
        </div>
      </section>
  );
}
