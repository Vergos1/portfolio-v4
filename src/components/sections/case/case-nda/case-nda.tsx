import type { CaseMedia, Project } from '@/types';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { CASE_NDA_SIZES, IMG_W, IMG_H } from '@/constants';
import { CutTitle } from '@/components/ui';
import { CaseOpen } from '../case-open';

export async function CaseNda({ p, media, no }: { p: Project; media: CaseMedia[]; no: string }) {
  if (!p.nda) return null;
  const t = await getTranslations('case');
  const at = (kind: CaseMedia['kind']) => media.findIndex(m => m.kind === kind);
  const cover = at('cover'), nda = at('nda');
  return (
    <section aria-labelledby="n-h" id="cnda">
      <div className="sh"><div className="no">{no}</div><h2 id="n-h"><CutTitle plain={t('nA')} cut={t('nB')} seed={64} /></h2><p className="lead">{t('nLead')}</p></div>
      <div className="ndabox" id="cndabox">
        <div className="two">
          {cover >= 0 && (
            <figure className="shot"><span className="tape" aria-hidden="true" /><span className="chip lbl">{t('nMain')}</span>
              <div className="cv"><Image src={p.cover} width={IMG_W} height={IMG_H} alt={`${p.title}: ${t('nMain').toLowerCase()}`} sizes={CASE_NDA_SIZES} /></div>
              <figcaption>{t('nMain')}</figcaption><CaseOpen index={cover} label={media[cover].open} /></figure>
          )}
          <figure className="shot"><span className="tape r" aria-hidden="true" /><span className="chip lbl" style={{ background: '#E0312A', color: '#fff' }}>NDA</span>
            <div className="cv"><Image src={p.nda} width={IMG_W} height={IMG_H} alt={`${p.title}: ${t('nNda').toLowerCase()}`} sizes={CASE_NDA_SIZES} /></div>
            <figcaption>{t('nNda')}</figcaption><CaseOpen index={nda} label={media[nda].open} /></figure>
        </div>
        <div className="why"><p>{p.ndaNote}</p><ul>{(t.raw('nList') as string[]).map(x => <li key={x}>{x}</li>)}</ul></div>
      </div>
    </section>
  );
}
