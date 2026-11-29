import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export async function CaseFooter() {
  const t = await getTranslations('case');
  const tc = await getTranslations('common');
  return (
    <div className="cfoot">
        <p>{t('footP')}</p>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <Link className="btn k" href="/contact">{t('footBtn')}</Link><Link className="lnk" href="/works">{tc('back')}</Link>
        </div>
      </div>
  );
}
