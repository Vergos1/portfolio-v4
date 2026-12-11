import type { Project } from '@/types';
import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';

export async function CaseResults({ p, no }: { p: Project; no: string }) {
  const t = await getTranslations('case');
  const tools = [p.stack, p.stackMore ?? ''].join(',').split(',').map(s => s.trim()).filter(Boolean);
  return (
    <section aria-labelledby="r-h">
        <div className="sh"><div className="no">{no}</div><h2 id="r-h"><CutTitle plain={t('rA')} cut={t('rB')} seed={35} /></h2><p className="lead">{p.rLead ?? t('rLead')}</p></div>
        <div className={p.result2 ? 'give' : 'give one'} id="cres">
          <div className={p.result2 ? 'gv w2' : 'gv w4'}><span className="tm">{t('rMain')}</span><h3>{p.result.label}</h3><div className="big">{p.result.big}</div></div>
          {p.result2 && <div className="gv w2 l"><span className="tm">{t('rSecond')}</span><h3>{p.result2.label}</h3><div className="big">{p.result2.big}</div></div>}
          <div className="gv w2 k"><span className="tm">{t('rTermH')}</span><h3>{p.role}</h3><div className="big">{p.term}</div></div>
          <div className="gv w3"><span className="tm">{t('rStackH')}</span><p>{p.stack}</p>{p.stackMore && <p className="more"><b>{t('rMore')}</b> {p.stackMore}</p>}<div className="big">{tools.length}<small>{t('rTools', { n: tools.length })}</small></div></div>
          <div className="gv w3"><span className="tm">{t('rClientH')}</span><p>{p.client}</p><div className="big">{p.year}</div></div>
        </div>
      </section>
  );
}
