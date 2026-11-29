'use client';
import { useState } from 'react';
import type { Chip } from '@/types';
import { PhysicsStackMotion } from './physics-stack.motion.lazy';

export function PhysicsStack({ chips, listLabel, hint, height }: { chips: Chip[]; listLabel: string; hint?: string; height?: string }) {
  // the element in state, not a ref: the lazy motion child mounts only once the box exists (a child's effects run
  // before its parent's ref is attached)
  const [box, setBox] = useState<HTMLDivElement | null>(null);

  return (
    <div className="phys" ref={setBox} style={height ? { height } : undefined}>
      {box && <PhysicsStackMotion box={box} />}
      <ul aria-label={listLabel}>
        {chips.map((c, i) => (
          <li key={i} className={['dymo', c.tone].filter(Boolean).join(' ')}>{c.label}{c.years != null && <small>{c.years}</small>}</li>
        ))}
      </ul>
      {hint && <span className="hint2 mono">{hint}</span>}
    </div>
  );
}
