import type { CaseMedia } from '@/types';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { CASE_PROOFS_MAX_NAMED, caseTileSizes } from '@/constants';
import { CutTitle } from '@/components/ui';
import { CaseOpen } from '../case-open';
import { pad, proofSpan, TAPES } from '../case.shared';

export async function CaseProofs({ proofs, no, lead }: { proofs: { m: CaseMedia; i: number }[]; no: string; lead?: string }) {
  const t = await getTranslations('case');
  const n = proofs.length;
  return (
    <section aria-labelledby="s-h" id="cshots">
      <div className="sh"><div className="no">{no}</div><h2 id="s-h"><CutTitle plain={t('sA')} cut={t('sB')} seed={52} /></h2><p className="lead">{lead ?? t('sLead')}</p></div>
      <div className="proofs" id="csheet" data-n={n > CASE_PROOFS_MAX_NAMED ? 'many' : String(n)} data-odd={n % 2 === 1 ? '' : undefined}>
        {proofs.map(({ m, i }, k) => {
          const img = <Image src={m.src} width={m.w} height={m.h} alt={m.alt} sizes={caseTileSizes(proofSpan(n, k), n % 2 === 1 && k === 0)} />;
          return m.kind === 'film' ? (
            <figure key={m.src} className="tile film">
              <span className={'tape' + TAPES[k % 3]} aria-hidden="true" />
              <div className="cv">{img}<span className="play" aria-hidden="true"><svg viewBox="0 0 10 12"><path d="M0 0L10 6L0 12Z" /></svg></span></div>
              <figcaption><span>{t('film')}</span><span>{t('filmPlay')}</span></figcaption>
              <CaseOpen index={i} label={m.open} />
            </figure>
          ) : (
            <figure key={m.src} className="tile">
              <span className={'tape' + TAPES[k % 3]} aria-hidden="true" />
              <div className="cv">{img}</div>
              <figcaption>{t('shot')} {pad(m.n ?? k + 1)}</figcaption>
              <CaseOpen index={i} label={m.open} />
            </figure>
          );
        })}
      </div>
    </section>
  );
}
