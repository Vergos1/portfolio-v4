import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { Cut } from '@/components/ui';

export async function LabOutro() {
  const t = await getTranslations('lab');
  return (
    <section className="outro" aria-labelledby="oh">
        <h2 id="oh"><span>{t('oA')}</span> <Cut text={t('oB')} seed={23} label={t('oBLabel')} /></h2>
        <div className="txt"><p>{t('oP')}</p><Link className="btn" href="/contact">{t('oBtn')}</Link></div>
      </section>
  );
}
