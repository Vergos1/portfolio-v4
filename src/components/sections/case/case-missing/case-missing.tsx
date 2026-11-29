import type { CSSProperties } from 'react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { CutTitle } from '@/components/ui';

export async function CaseMissing() {
  const t = await getTranslations('case');
  const cut = t('missCut');
  return (
    <>
      <section className="pagehead" aria-labelledby="ph">
        <div className="no" aria-hidden="true">??</div>
        {/* sized like a case title, so a long cut-out word («ЗАГУБИВСЯ») never runs into the lead or off a phone screen */}
        <h1 id="ph" className="ctitle" style={{ '--len': Math.max(5, cut.length) } as CSSProperties}>
          <CutTitle plain={t('missH')} cut={cut} seed={9} />
        </h1>
        <p className="lead">{t('missP')}</p>
      </section>
      <div className="miss"><p>{t('missP')}</p><div><Link className="btn" href="/works">{t('missBtn')}</Link></div></div>
    </>
  );
}
