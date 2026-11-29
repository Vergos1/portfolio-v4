'use client';
import { PRESS_EASE, PRESS_PHONE_QUERY } from '@/constants';

export const now = () => performance.now();
export const px = (p: readonly [number, number]) => `${p[0]}px ${p[1]}px`;

const mq = (q: string) => { try { return matchMedia(q).matches; } catch { return false; } };
export const reduced = () => mq('(prefers-reduced-motion: reduce)');
export const phone = () => mq(PRESS_PHONE_QUERY);

type EaseName = keyof typeof PRESS_EASE;
let linearOk: boolean | null = null;
export function ease(name: EaseName | 'step' | 'linear'): string {
  if (name === 'step') return 'steps(1, start)';
  if (name === 'linear') return 'linear';
  if (linearOk === null) { try { linearOk = CSS.supports('animation-timing-function', 'linear(0, 1)'); } catch { linearOk = false; } }
  return PRESS_EASE[name][linearOk ? 0 : 1];
}

type Timer = { at: number; fn: () => void; done: boolean; id: number; drop?: boolean; run: () => void };
let timers: Timer[] = [];
let frozen = false;
export const isFrozen = () => frozen;
const report = (e: unknown) => setTimeout(() => { throw e; });

export function at(time: number, fn: () => void, drop = false): Timer {
  const r: Timer = { at: time, fn, done: false, id: 0, drop, run: () => {} };
  r.run = () => { if (r.done) return; r.done = true; try { fn(); } catch (e) { report(e); } };
  if (!frozen) r.id = window.setTimeout(r.run, Math.max(0, time - now()));
  timers.push(r);
  return r;
}
export function clearTimers(filter?: (r: Timer) => boolean) {
  timers.forEach(r => { if (!filter || filter(r)) { r.done = true; clearTimeout(r.id); } });
  timers = timers.filter(r => !r.done);
}

type Started = Animation & { __st?: number | null };
export function play(n: Element | null, kf: Keyframe[], start: number, dur: number, easing: string, fill: FillMode = 'both', extra?: KeyframeAnimationOptions): Animation | null {
  if (!n) return null;
  try {
    const a = n.animate(kf, { duration: Math.max(0, dur), easing, fill, ...extra }) as Started;
    a.startTime = a.__st = start;
    if (frozen) a.pause();
    return a;
  } catch { return null; }
}
export const animsOf = (root: Element, subtree = true): Animation[] => { try { return root.getAnimations({ subtree }); } catch { return []; } };
export const cancelAll = (root: Element) => animsOf(root).forEach(a => { try { a.cancel(); } catch { } });
export const translateOf = (n: Element) => { const v = getComputedStyle(n).translate; return !v || v === 'none' ? '0px 0px' : v; };

export function seekTo(root: Element, T1: number) {
  frozen = true;
  timers.forEach(r => { if (!r.done) clearTimeout(r.id); });
  for (let due; (due = timers.filter(r => !r.done && r.at <= T1)).length;) due.sort((a, b) => a.at - b.at)[0].run();
  animsOf(root).forEach(x => {
    const a = x as Started;
    if (a.__st == null) a.__st = a.startTime != null ? Number(a.startTime) : Number(document.timeline.currentTime);
    a.pause();
    if (a.__st != null) a.currentTime = T1 - a.__st;
  });
}
export const timersInfo = () => timers.map(r => [Math.round(r.at), r.done, !!r.drop] as const);
