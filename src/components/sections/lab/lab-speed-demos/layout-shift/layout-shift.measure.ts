import { LAB_LAYOUT_SHIFT as C } from '@/constants';

export const HAS_LAYOUT_SHIFT = (() => {
  try { return PerformanceObserver.supportedEntryTypes.includes('layout-shift'); } catch { return false; }
})();

export type ShiftEntry = { value: number; startTime: number };

type Clip = { x0: number; y0: number; x1: number; y1: number };

const clipR = (r: DOMRect): Clip => ({ x0: Math.max(0, r.left), y0: Math.max(0, r.top), x1: Math.min(C.VW, r.right), y1: Math.min(C.VH, r.bottom) });
const unionArea = (all: Clip[]) => {
  const rs = all.filter(r => r.x1 > r.x0 && r.y1 > r.y0);
  const ys = [...new Set(rs.flatMap(r => [r.y0, r.y1]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 0; i < ys.length - 1; i++) {
    const y0 = ys[i], y1 = ys[i + 1];
    const xs = rs.filter(r => r.y0 <= y0 && r.y1 >= y1).map(r => [r.x0, r.x1]).sort((a, b) => a[0] - b[0]);
    let w = 0, a0 = 0, a1 = -1;
    for (const [a, b] of xs) { if (a > a1) { if (a1 > a0) w += a1 - a0; a0 = a; a1 = b; } else a1 = Math.max(a1, b); }
    if (a1 > a0) w += a1 - a0;
    area += w * (y1 - y0);
  }
  return area;
};

export const blocks = (fd: Document) => new Map([...fd.body.children].map(el => [el, el.getBoundingClientRect()]));

export function estimate(before: Map<Element, DOMRect>, after: Map<Element, DOMRect>): number {
  const rects: Clip[] = []; let dist = 0;
  for (const [el, a] of before) {
    const b = after.get(el); if (!b) continue;
    const d = Math.max(Math.abs(b.left - a.left), Math.abs(b.top - a.top));
    if (d < C.MOVE_MIN || (!(a.width * a.height) && !(b.width * b.height))) continue;
    dist = Math.max(dist, d); rects.push(clipR(a), clipR(b));
  }
  return rects.length ? unionArea(rects) / (C.VW * C.VH) * Math.min(1, dist / Math.max(C.VW, C.VH)) : 0;
}
