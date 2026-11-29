import { getTranslations } from 'next-intl/server';
import { Cut } from '@/components/ui';

export async function ContactHead() {
  const t = await getTranslations('contact');
  return (
    <section className="pagehead" aria-labelledby="ph">
        <div className="no" aria-hidden="true">05</div>
        <h1 id="ph"><span className="cutpair"><Cut text={t('hB')} seed={81} />{' '}<span>{t('hA')}</span></span></h1>
        <p className="lead">{t('lead')}</p>
      </section>
  );
}
