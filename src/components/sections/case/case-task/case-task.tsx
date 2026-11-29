import type { Project } from '@/types';
import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function CaseTask({ p, no }: { p: Project; no: string }) {
  const t = await getTranslations('case');
  return (
    <section aria-labelledby="t-h">
        <div className="sh"><div className="no">{no}</div><h2 id="t-h"><CutTitle plain={t('tA')} cut={t('tB')} seed={18} /></h2><p className="lead">{t('tLead')}</p></div>
        <div className="task">
          <div className="prose" id="ctask"><p>{p.task}</p></div>
          <aside id="cshort"><span className="mono">{t('shortH')}</span><b>{p.role}</b><p>{p.short}</p></aside>
        </div>
      </section>
  );
}
