'use client';
import { useCaseView } from '../case-viewer';

export function CaseOpen({ index, label }: { index: number; label: string }) {
  const open = useCaseView();
  return (
    <button type="button" className="openv" aria-label={label} onClick={e => open(index, e.currentTarget)}>
      <span className="zoom" aria-hidden="true">+</span>
    </button>
  );
}
