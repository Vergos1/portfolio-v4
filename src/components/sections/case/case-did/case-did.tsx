import type { Project } from '@/types';
import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';
import { pad } from '../case.shared';

export async function CaseDid({ p, no }: { p: Project; no: string }) {
  const t = await getTranslations('case');
  return (
    <section aria-labelledby="d-h">
        <div className="sh"><div className="no">{no}</div><h2 id="d-h"><CutTitle plain={t('dA')} cut={t('dB')} seed={27} /></h2><p className="lead">{t('dLead')}</p></div>
        <ol className="did" id="cdid">
          {p.did.map((d, i) => <li key={i}><span className="n" aria-hidden="true">{pad(i + 1)}</span><p>{d}</p></li>)}
        </ol>
      </section>
  );
}
