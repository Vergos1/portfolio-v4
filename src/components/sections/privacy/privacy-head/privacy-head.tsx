import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function PrivacyHead() {
  const t = await getTranslations('privacy');
  return (
    <section className="pagehead" aria-labelledby="ph">
        <div className="no" aria-hidden="true">§</div>
        <h1 id="ph"><CutTitle plain={t('hA')} cut={t('hB')} seed={17} /></h1>
        <p className="lead">{t('lead')}</p>
      </section>
  );
}
