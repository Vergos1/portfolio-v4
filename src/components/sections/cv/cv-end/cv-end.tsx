import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export async function CvEnd() {
  const t = await getTranslations('cv');
  return (
    <div className="cvend"><p>{t('endP')}</p><Link className="btn" href="/contact">{t('endBtn')}</Link></div>
  );
}
