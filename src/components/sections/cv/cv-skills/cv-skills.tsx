import { getTranslations } from 'next-intl/server';
import type { CvGroup } from '@/types';

export async function CvSkills() {
  const t = await getTranslations('cv');
  const raw = <T,>(k: string) => t.raw(k) as T;
  return (
    <section className="cvrow" aria-labelledby="h-sk"><h2 id="h-sk"><span>{t('sSk')}</span>{' '}<small>{t('sSkS')}</small></h2><div className="body">
        <div className="skills" id="skills">
          {raw<CvGroup[]>('skills').map(([g, list]) => (
            <div key={g}><h3>{g}</h3><ul>{list.map(([n]) => <li key={n}><span>{n}</span></li>)}</ul></div>
          ))}
        </div>
      </div><span className="rule" aria-hidden="true" /></section>
  );
}
