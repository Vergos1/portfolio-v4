import type { CSSProperties } from 'react';

type Props = {
  label: string;
  caption: string;
  max: number; good: number; poor: number;
  step: number;
  fmt: (value: number, end: boolean) => string;
};

const vars = (v: Record<string, string | number>) => v as CSSProperties;

export function LabZoneRuler({ label, caption, max, good, poor, step, fmt }: Props) {
  const at = (v: number) => +(v / max).toFixed(4);
  return (
    <div className="zr" role="img" aria-label={label}>
      <div className="zr-tz"><span className="zr-tag" hidden><b /></span></div>
      <div className="zr-strip" style={vars({ '--step': `${step}%` })}>
        <i className="zr-band g" style={vars({ '--a': 0, '--b': at(good) })} />
        <i className="zr-band p" style={vars({ '--a': at(poor), '--b': 1 })} />
        <span className="zr-ticks" />
        <span className="zr-lab first" style={vars({ '--p': 0 })}>{fmt(0, false)}</span>
        <span className="zr-lab" style={vars({ '--p': at(good) })}>{fmt(good, false)}</span>
        <span className="zr-lab" style={vars({ '--p': at(poor) })}>{fmt(poor, false)}</span>
        <span className="zr-lab last" style={vars({ '--p': 1 })}>{fmt(max, true)}</span>
      </div>
      <p className="zr-cap">{caption}</p>
    </div>
  );
}
