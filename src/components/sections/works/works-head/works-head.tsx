import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function WorksHead() {
  const t = await getTranslations('works');
  return (
    <section className="pagehead" aria-labelledby="ph">
        <div className="no" aria-hidden="true">03</div>
        <h1 id="ph"><CutTitle plain={t('hA')} cut={t('hB')} seed={44} /></h1>
        <p className="lead">{t('lead')}</p>
      </section>
  );
}
