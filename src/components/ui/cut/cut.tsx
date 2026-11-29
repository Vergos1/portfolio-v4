import type { CSSProperties, ElementType } from 'react';
import { wordEm } from './cut.metrics';

const SKINS = [
  { bg: 'var(--scrap-light)', fg: 'var(--on-accent)' }, { bg: 'var(--scrap-dark)', fg: 'var(--scrap-dark-ink)' }, { bg: 'var(--orange)', fg: 'var(--on-accent)' },
  { bg: 'var(--lime)', fg: 'var(--on-accent)' }, { bg: 'var(--scrap-light)', fg: 'var(--on-accent)' },
];
const rnd = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const sentence = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

type CutProps = {
  text: string;
  seed?: number;
  tilt?: number;
  label?: string;
  hidden?: boolean;
  as?: ElementType;
  className?: string;
  id?: string;
  /** no [data-cut]: the shared hover scatter and heading fly-in skip it (the lab's runaway letters animate themselves) */
  plain?: boolean;
};

export function Cut({ text, seed = 3, tilt = 7, label, hidden, as: Tag = 'span', className, id, plain }: CutProps) {
  const r = rnd(seed);
  const words = text.trim().split(' ');
  return (
    <Tag data-cut={plain ? undefined : ''} id={id} className={['cut', className].filter(Boolean).join(' ')} aria-hidden={hidden || undefined}>
      {!hidden && <span className="sr">{label ?? sentence(text.trim())}</span>}
      <span aria-hidden="true" style={{ display: 'contents' }}>
        {words.map((word, wi) => (
          <span key={wi} style={{ display: 'contents' }}>
            <span className="w" style={{ '--wem': wordEm(word) } as CSSProperties}>
              {[...word].map((ch, ci) => {
                const s = SKINS[Math.floor(r() * SKINS.length)];
                const rot = ((r() - 0.5) * tilt).toFixed(1);
                const style: CSSProperties = { background: s.bg, color: s.fg, transform: `rotate(${rot}deg)` };
                // the glyph is drawn by CSS (::before), so the page text holds the word once (the .sr copy) for search engines
                return <span key={ci} className="c" data-r={rot} data-ch={ch} style={style} />;
              })}
            </span>
            {wi < words.length - 1 && <span className="sp" />}
          </span>
        ))}
      </span>
    </Tag>
  );
}

export function CutTitle({ plain, cut, seed, tilt }: { plain?: string; cut: string; seed?: number; tilt?: number }) {
  if (!plain) return <Cut text={cut} seed={seed} tilt={tilt} />;
  return (
    <span className="cutpair">
      <span>{plain}</span>{' '}
      <Cut text={cut} seed={seed} tilt={tilt} />
    </span>
  );
}
