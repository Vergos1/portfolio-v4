import type { Project } from '@/types';
import type { CSSProperties } from 'react';
import { Cut } from '@/components/ui';
import { pad } from '../case.shared';

export function CaseHead({ p, idx, total }: { p: Project; idx: number; total: number }) {
  return (
    <section className="pagehead" aria-labelledby="ph">
      <div className="no" aria-hidden="true">{pad(idx + 1)}/{pad(total)}</div>
      <h1 id="ph" className="ctitle" style={{ '--len': Math.max(5, p.title.length) } as CSSProperties}>
        <Cut text={p.title.toUpperCase()} seed={7 + idx * 13} tilt={6} label={p.title} />
      </h1>
      <p className="lead">{p.short}</p>
    </section>
  );
}
