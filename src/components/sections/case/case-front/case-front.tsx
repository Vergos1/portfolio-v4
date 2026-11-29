import type { CaseMedia, Project, ProjectType } from '@/types';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { CASE_COVER_SIZES, IMG_Q_SHOT } from '@/constants';
import { CaseOpen } from '../case-open';

export async function CaseFront({ p, cover }: { p: Project; cover?: { media: CaseMedia; index: number } }) {
  const t = await getTranslations('case');
  const tc = await getTranslations('common');
  const types = tc.raw('types') as Record<ProjectType, string>;
  const tools = p.stack.split(',').map(s => s.trim());
  return (
    <div className="cfront">
      <div className="ccover">
        {cover ? (
          <figure className="print" id="cprint">
            <span className="tape" aria-hidden="true" />
            <div className="cv">
              <Image src={cover.media.src} width={cover.media.w} height={cover.media.h} quality={IMG_Q_SHOT} alt={cover.media.alt}
                loading="eager" fetchPriority="high" sizes={CASE_COVER_SIZES} />
            </div>
            <figcaption><span>{p.title}, {p.year}</span><span>{t('cover')}</span></figcaption>
            <CaseOpen index={cover.index} label={cover.media.open} />
          </figure>
        ) : (
          <figure className="print poster" id="cprint">
            <span className="tape" aria-hidden="true" />
            <div className="cv">
              <span className="pk">{t('rMain')}</span><b className="pb">{p.result.big}</b><p className="pl">{p.result.label}</p>
              <span className="ring" aria-hidden="true">{p.year}</span>
            </div>
            <figcaption><span>{p.title}, {p.year}</span><span>{types[p.type]}</span></figcaption>
          </figure>
        )}
      </div>
      <div className="facts">
        <dl className="cmeta" id="cmeta">
          {[[t('lClient'), p.client], [t('lType'), null], [t('lYear'), String(p.year)], [t('lRole'), p.role], [t('lTerm'), p.term]].map(([k, v], i) => (
            <div key={i}><dt>{k}</dt><dd>{v ?? <span className={`chip ${p.type}`}>{types[p.type]}</span>}</dd></div>
          ))}
        </dl>
        <div className="cstack" id="cstack">
          <span className="mono">{t('lStack')}</span>
          {tools.map((s, i) => <span key={s} className={`dymo ${['o', '', 'l'][i % 3]}`.trim()}>{s}</span>)}
        </div>
      </div>
    </div>
  );
}
