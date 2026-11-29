'use client';
import type { PressBoot } from '@/types';
import { PRESS_T } from '@/constants';
import { now } from './press.motion';

type LoadedImg = HTMLImageElement & { __pressLoaded?: number };
export const bootInfo = (): PressBoot | null => (window as Window & { __pressBoot?: PressBoot }).__pressBoot ?? null;

function fcp(): Promise<number> {
  return new Promise(res => {
    const get = () => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
    const v = get(); if (v != null) return res(v);
    try {
      const po = new PerformanceObserver(list => { const e = list.getEntriesByName('first-contentful-paint')[0]; if (e) { po.disconnect(); res(e.startTime); } });
      po.observe({ type: 'paint', buffered: true });
    } catch { res(0); }
    setTimeout(() => res(get() || 0), PRESS_T.CAP);
  });
}
function fontsReady(): Promise<number> {
  return new Promise(res => {
    const at = () => bootInfo()?.fontsAt || 0;
    try { const f = document.fonts; if (f.status === 'loaded') res(at()); else f.ready.then(() => res(Math.max(at(), now())), () => res(now())); } catch { res(0); }
  });
}
function imgReady(img: LoadedImg): Promise<[number, number]> {
  return new Promise(res => {
    const decode = (t: number) => { const fin = () => res([t, now()]); if (img.decode) img.decode().then(fin, fin); else fin(); };
    if (img.complete) return decode(img.__pressLoaded || now());
    const done = () => { img.removeEventListener('load', done); img.removeEventListener('error', done); decode(img.__pressLoaded || now()); };
    img.addEventListener('load', done); img.addEventListener('error', done);
  });
}
export function measure(overlay: Element, withFcp: boolean): Promise<{ v: number; ready: number }> {
  const vw = innerWidth, vh = innerHeight;
  const imgs = [...document.images].filter(img => {
    if (overlay.contains(img)) return false;
    const r = img.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw;
  });
  return Promise.all([withFcp ? fcp() : Promise.resolve(0), fontsReady(), Promise.all(imgs.map(imgReady))]).then(([f, fo, im]) => {
    const v = Math.max(f, fo, ...im.map(x => x[0]));
    return { v, ready: Math.max(v, ...im.map(x => x[1])) };
  });
}
export function inkStart(plate: Element, cb: (t: number) => void) {
  let done = false;
  const fin = (t: number) => { if (!done) { done = true; cb(t); } };
  try {
    const a = plate.getAnimations().find(x => /^press-(on|drift)$/.test((x as CSSAnimation).animationName));
    if (a) a.ready.then(() => fin(a.startTime != null ? Number(a.startTime) : now()), () => fin(now()));
  } catch { }
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const fp = performance.getEntriesByName('first-paint')[0];
    fin(fp ? fp.startTime : now());
  }));
}
