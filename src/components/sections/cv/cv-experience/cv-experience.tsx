import { getTranslations } from 'next-intl/server';
import type { CvJob } from '@/types';

export async function CvExperience() {
  const t = await getTranslations('cv');
  const raw = <T,>(k: string) => t.raw(k) as T;
  const html = (s: string) => ({ __html: s });
  return (
    <section className="cvrow" aria-labelledby="h-ex"><h2 id="h-ex"><span>{t('sEx')}</span>{' '}<small>{t('sExS')}</small></h2><div className="body">
        <div className="jobs" id="jobs">
          {raw<CvJob[]>('jobs').map(([y, co, role, items]) => {
            const [a, b] = y.split(' — ');
            return (
              <article className="job" key={y}>
                <div className="when">{b !== undefined ? <>{a}—<br />{b}</> : y}</div>
                <div><h3>{co} <span>{role}</span></h3></div>
                <ul>{items.map((it, i) => <li key={i} dangerouslySetInnerHTML={html(it)} />)}</ul>
              </article>
            );
          })}
        </div>
      </div><span className="rule" aria-hidden="true" /></section>
  );
}
