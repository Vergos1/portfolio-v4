import type { CSSProperties, ReactNode } from 'react';
import { BRIEF_CARD_SIZE, OG_COLORS as C, OG_CUT_FILLS, OG_CUT_TILTS, OG_SIZE } from '@/constants';

const MONO = 'JetBrains Mono';
const DISPLAY = 'Fixel Display';
const INK_FILLS = new Set(['ink']);
/** Capitals in the text itself: the renderer measures a line before CSS text-transform, so the box came out narrow. */
const up = (s: string) => s.toLocaleUpperCase('uk');

function Cut({ word, size, seed = 0 }: { word: string; size: number; seed?: number }) {
  return (
    <div style={{ display: 'flex', gap: Math.round(size * 0.07) }}>
      {[...word].map((ch, i) => {
        const fill = OG_CUT_FILLS[(i + seed) % OG_CUT_FILLS.length];
        return (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: `${Math.round(size * 0.06)}px ${Math.round(size * 0.09)}px ${Math.round(size * 0.03)}px`,
            border: `3px solid ${C.ink}`, boxShadow: '4px 5px 0 rgba(0,0,0,0.2)',
            background: C[fill], color: INK_FILLS.has(fill) ? C.paper2 : C.ink,
            transform: `rotate(${OG_CUT_TILTS[(i + seed) % OG_CUT_TILTS.length]}deg)`,
            fontFamily: DISPLAY, fontSize: size, lineHeight: 1,
          }}>{ch}</div>
        );
      })}
    </div>
  );
}

function rowsOf(title: string): string[][] {
  const rows: string[][] = [];
  for (const w of title.toUpperCase().split(/\s+/).filter(Boolean)) {
    const last = rows.at(-1);
    if (last && ([...w].length <= 3 || last.every(x => [...x].length <= 3))) last.push(w); else rows.push([w]);
  }
  return rows;
}

function CutRow({ words, size, seed }: { words: string[]; size: number; seed: number }) {
  return (
    <div style={{ display: 'flex', gap: Math.round(size * 0.4) }}>
      {words.map((w, i) => <Cut key={i} word={w} size={size} seed={seed + i * 2} />)}
    </div>
  );
}

function cutSize(rows: string[][], width: number, height: number, max: number) {
  const longest = Math.max(...rows.map(r => r.reduce((n, w) => n + [...w].length, 0) + (r.length - 1) * 0.5));
  const byWidth = (width - longest * 30) / (longest * 0.8);
  const rowsN = rows.length;
  const byHeight = (height - 16 * (rowsN - 1)) / rowsN / 1.12 - 6;
  return Math.floor(Math.max(40, Math.min(max, byWidth, byHeight)));
}

function Sheet({ host, logo, logoZ, children }: { host: string; logo: string; logoZ: string; children: ReactNode }) {
  return (
    <div style={{ ...OG_SIZE, display: 'flex', position: 'relative', background: C.paper, color: C.ink, fontFamily: 'Fixel Text' }}>
      {[100, 200, 300, 400, 500, 600].map(y => (
        <div key={y} style={{ position: 'absolute', left: 0, right: 0, top: y, height: 1, background: C.rule }} />
      ))}
      {children}
      <div style={{ position: 'absolute', left: 48, bottom: 46, fontFamily: MONO, fontSize: 17, color: C.grey }}>{host}</div>
      <div style={{ position: 'absolute', right: 48, bottom: 44, display: 'flex', alignItems: 'center', gap: 10, fontFamily: DISPLAY, fontSize: 31 }}>
        <div style={{ display: 'flex' }}>{logo}</div>
        <div style={{ display: 'flex', background: C.orange, padding: '2px 10px', transform: 'rotate(-4deg)' }}>{logoZ}</div>
      </div>
    </div>
  );
}

const meta: CSSProperties = { display: 'flex', fontFamily: MONO, fontSize: 19, letterSpacing: 1.1 };

export type OgMark = { host: string; logo: string; logoZ: string };

export function OgCase({ mark, cover, caption, title, kicker, result }: {
  mark: OgMark; cover: string; caption: string; title: string; kicker: string;
  result?: { big: string; label: string };
}) {
  const rows = rowsOf(title);
  const size = cutSize(rows, 516, 190, 88);
  return (
    <Sheet {...mark}>
      <div style={{
        position: 'absolute', left: 48, top: 128, width: 528, display: 'flex', flexDirection: 'column',
        background: C.paper2, border: `3px solid ${C.ink}`, padding: '14px 14px 50px',
        transform: 'rotate(-3deg)', boxShadow: '10px 12px 0 rgba(0,0,0,0.85)',
      }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img>, next/image does not apply */}
        <img src={cover} alt="" width={494} height={309} style={{ objectFit: 'cover', border: `1px solid ${C.ink}` }} />
        <div style={{ position: 'absolute', left: 17, bottom: 14, fontFamily: MONO, fontSize: 16, letterSpacing: 0.6 }}>{up(caption)}</div>
        <div style={{ position: 'absolute', top: -18, left: 198, width: 132, height: 36, background: C.tape, transform: 'rotate(-5deg)' }} />
      </div>
      <div style={{ position: 'absolute', left: 636, top: 104, width: 516, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {rows.map((r, i) => <CutRow key={i} words={r} size={size} seed={i * 3} />)}
        </div>
        <div style={{ ...meta, marginTop: 30 }}>{up(kicker)}</div>
        {result && (
          <div style={{
            display: 'flex', flexDirection: 'column', alignSelf: 'flex-start', marginTop: 22, marginLeft: 6, maxWidth: 360,
            background: C.lime, border: `3px solid ${C.ink}`, padding: '14px 19px', transform: 'rotate(2deg)',
          }}>
            <div style={{ display: 'flex', fontFamily: DISPLAY, fontSize: 62, lineHeight: 0.9 }}>{result.big}</div>
            <div style={{ display: 'flex', marginTop: 8, fontFamily: MONO, fontSize: 15, lineHeight: 1.3, letterSpacing: 0.6 }}>{up(result.label)}</div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

export function OgPage({ mark, lead, title, stamp, stampLow, metaLine }: {
  mark: OgMark; lead: string; title: string; stamp: string; metaLine: string;
  stampLow?: boolean;
}) {
  const rows = rowsOf(title);
  const size = cutSize(rows, 1104, 300, 108);
  return (
    <Sheet {...mark}>
      <div style={{ position: 'absolute', left: 48, top: 60, maxWidth: 640, display: 'flex', fontFamily: DISPLAY, fontSize: 62, lineHeight: 1 }}>{lead}</div>
      <div style={{ position: 'absolute', left: 48, top: 168, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {rows.map((r, i) => <CutRow key={i} words={r} size={size} seed={i * 4} />)}
      </div>
      <div style={{
        position: 'absolute', right: 70, ...(stampLow ? { top: 400 } : { top: 70 }), display: 'flex', padding: 4,
        border: `3px solid ${C.stamp}`, transform: 'rotate(-9deg)',
      }}>
        <div style={{
          display: 'flex', flexDirection: 'column', padding: '10px 16px 8px', border: `2px solid ${C.stamp}`,
          fontFamily: DISPLAY, fontSize: 26, lineHeight: 1.05, letterSpacing: 0.5, color: C.stamp,
        }}>
          <div style={{ display: 'flex' }}>{up(stamp).split(' ')[0]}</div>
          <div style={{ display: 'flex' }}>{up(stamp).split(' ').slice(1).join(' ')}</div>
        </div>
      </div>
      <div style={{ ...meta, position: 'absolute', left: 50, top: 512 }}>{up(metaLine)}</div>
    </Sheet>
  );
}

export function OgBrief({ words, list }: { words: string[]; list?: string }) {
  const rows = words.map(w => w.split(' '));
  const size = cutSize(rows, 1040, list ? 150 : 230, rows.length > 1 ? 96 : 120);
  return (
    <div style={{ ...BRIEF_CARD_SIZE, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 24, position: 'relative', background: C.orange, color: C.ink, fontFamily: DISPLAY }}>
      <div style={{ display: 'flex', position: 'absolute', left: 34, top: 26, fontSize: 28 }}>НОВА ЗАЯВКА</div>
      {rows.map((r, i) => <CutRow key={i} words={r} size={size} seed={i * 3} />)}
      {list && <div style={{ display: 'flex', fontSize: 34 }}>{list}</div>}
      <div style={{ display: 'flex', position: 'absolute', right: 34, bottom: 24, fontSize: 28 }}>ЯНЧУК DEV</div>
    </div>
  );
}
