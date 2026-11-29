import { LAB_BUS_LANE as C } from '@/constants';
import { onThemeChange, themeToken } from '@/lib';

export type MeterReading = { fps: number | null; longest: number; rate: number };

export type Meter = {
  size: () => void;
  start: (measureBase: boolean) => void;
  stop: () => void;
  destroy: () => void;
};

export function makeMeter(canvas: HTMLCanvasElement, { locale, reduced, mono }: { locale: string; reduced: boolean; mono: string }, onRead: (r: MeterReading) => void): Meter {
  const g = canvas.getContext('2d')!;
  const ts = new Float32Array(C.BUF); // relative to `base`, so float precision holds
  let head = 0, count = 0, base = 0, started = 0, raf = 0, lastText = 0, lastStrip = 0, W = 0, H = 0, dpr = 1;
  let baseMs = 1000 / 60, rate = 0, sampling = false, gaps: number[] = [];
  const msFmt = new Intl.NumberFormat(locale, { style: 'unit', unit: 'millisecond', unitDisplay: 'short', maximumFractionDigits: 1 });
  const at = (i: number) => ts[(head - count + i + C.BUF) % C.BUF] + base;
  let pal: { ink: string; dash: string; orange: string } | null = null, lastNow = 0;
  const palette = () => ({ ink: themeToken('ink'), dash: `rgb(${themeToken('ink-rgb')} / .6)`, orange: themeToken('orange') });
  const offTheme = onThemeChange(() => { pal = null; if (!raf && count && lastNow) (reduced ? drawStrip : draw)(lastNow); });
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, C.DPR); W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  };
  const draw = (now: number) => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const p = pal || (pal = palette());
    const x = (t: number) => W - (now - t) / C.WINDOW * W, y = (ms: number) => H - 3 - Math.min(ms, C.Y_MAX) / C.Y_MAX * (H - 18);
    g.font = `10px ${mono}`; g.fillStyle = p.ink;
    g.setLineDash([4, 4]); g.lineWidth = 1; g.strokeStyle = p.dash;
    ([[baseMs, 4], [C.LONG, 70]] as const).forEach(([ms, lx]) => { const yy = Math.round(y(ms)) + 0.5; g.beginPath(); g.moveTo(0, yy); g.lineTo(W, yy); g.stroke(); g.fillText(msFmt.format(Math.round(ms * 10) / 10), lx, yy - 3); });
    g.setLineDash([]);
    const pts: [number, number, number][] = [];
    for (let i = 1; i < count; i++) { const t1 = at(i); if (t1 < now - C.WINDOW) continue; const dt = t1 - at(i - 1); pts.push([x(t1), y(dt), dt]); }
    if (pts.length < 2) return;
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.lineWidth = 2; g.strokeStyle = p.ink; g.beginPath();
    pts.forEach((p, j) => (j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke();
    g.lineWidth = 3; g.strokeStyle = p.orange; g.beginPath();
    for (let j = 1; j < pts.length; j++) if (pts[j][2] > C.LONG) { g.moveTo(pts[j - 1][0], pts[j - 1][1]); g.lineTo(pts[j][0], pts[j][1]); }
    g.stroke();
    for (const p of pts) if (p[2] > C.Y_MAX) g.fillText(String(Math.round(p[2])), Math.min(p[0] + 3, W - 26), 11);
  };
  const drawStrip = (now: number) => {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const p = pal || (pal = palette());
    const n = rate || 60, slot = 1000 / n, cols = Math.min(n, Math.max(1, Math.floor((W - 12) / 7))), rows = Math.ceil(n / cols);
    const cell = Math.min((W - 12) / cols, (H - 12) / rows), s = Math.max(2, cell - 2);
    const hit = new Uint8Array(n);
    for (let i = 0; i < count; i++) { const k = Math.floor((at(i) - (now - 1000)) / slot); if (k >= 0 && k < n) hit[k] = 1; }
    g.lineWidth = 1; g.strokeStyle = p.ink; g.fillStyle = p.ink;
    const top = Math.max(6, (H - rows * cell) / 2);
    for (let k = 0; k < n; k++) { const cx = 6 + (k % cols) * cell, cy = top + Math.floor(k / cols) * cell; if (hit[k]) g.fillRect(cx, cy, s, s); else g.strokeRect(cx + 0.5, cy + 0.5, s - 1, s - 1); }
  };
  const read = (now: number) => {
    let fps = 0, longest = 0;
    for (let i = count - 1; i > 0; i--) { const t1 = at(i); if (t1 < now - C.WINDOW) break; if (t1 >= now - 1000) fps++; longest = Math.max(longest, t1 - at(i - 1)); }
    onRead({ fps: now - started >= 1000 ? fps : null, longest, rate });
  };
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame); lastNow = now;
    if (count) { const gap = now - at(count - 1); if (sampling) gaps.push(gap); }
    ts[head] = now - base; head = (head + 1) % C.BUF; count = Math.min(count + 1, C.BUF);
    if (sampling && now - started >= 1000) {
      sampling = false; gaps.sort((a, b) => a - b);
      const med = gaps[gaps.length >> 1];
      if (med) { baseMs = med; rate = Math.round(1000 / med); }
    }
    if (reduced) { if (now - lastStrip >= 1000) { lastStrip = now; drawStrip(now); } } else draw(now);
    if (now - lastText >= C.READOUT) { lastText = now; read(now); }
  };
  return {
    size,
    start(measureBase) { if (raf) return; size(); head = 0; count = 0; base = started = performance.now(); lastText = 0; lastStrip = 0; sampling = measureBase; gaps = []; raf = requestAnimationFrame(frame); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
    destroy() { cancelAnimationFrame(raf); raf = 0; canvas.width = 0; offTheme(); },
  };
}
