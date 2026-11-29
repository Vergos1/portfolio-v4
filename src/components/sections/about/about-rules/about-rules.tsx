import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function AboutRules() {
  const t = await getTranslations('about');
  const rules = [{ n: 1, c: 'o' }, { n: 2, c: '' }, { n: 3, c: 'k2' }, { n: 4, c: '' }, { n: 5, c: 'l' }, { n: 6, c: '' }];
  return (
    <section aria-labelledby="pr-h">
        <div className="sh"><div className="no">02</div><h2 id="pr-h"><CutTitle plain={t('prA')} cut={t('prB')} seed={38} /></h2><p className="lead">{t('prLead')}</p></div>
        <div className="pr6" id="pr6">
          {rules.map(r => (
            <div className={['p', r.c].filter(Boolean).join(' ')} key={r.n}>
              <span className="k">{String(r.n).padStart(2, '0')}</span><h3>{t(`p${r.n}h`)}</h3><p>{t(`p${r.n}`)}</p>
            </div>
          ))}
        </div>
      </section>
  );
}
