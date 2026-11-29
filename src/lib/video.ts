'use client';
import { VIDEO } from '@/constants';

type Cleanup = () => void;
type Connection = { saveData?: boolean };

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const saveData = () => !!(navigator as Navigator & { connection?: Connection }).connection?.saveData;
const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

export const videoAllowed = () => !reduced() && !saveData();

let idle: Promise<void> | null = null;
const whenIdle = () => idle ??= new Promise<void>(res => {
  const go = () => ('requestIdleCallback' in window ? requestIdleCallback(() => res(), { timeout: VIDEO.idleTimeout }) : setTimeout(res, 300));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
});

// touch screens play in view, but only once the visitor has touched the page (a swipe starts with a touch): a card on the first
let engaged: Promise<void> | null = null;
const whenEngaged = () => engaged ??= new Promise<void>(res => {
  const evs = ['touchstart', 'pointerdown', 'keydown', 'wheel'] as const; // not 'scroll': the page scrolls itself on load
  const go = () => { evs.forEach(e => removeEventListener(e, go, true)); res(); };
  evs.forEach(e => addEventListener(e, go, { capture: true, passive: true }));
});

const RETRY = 'pv-retry';

const load = (v: HTMLVideoElement) => {
  if (v.dataset.loaded) return;
  v.dataset.loaded = '1';
  const sm = !!v.dataset.webmSm && matchMedia(VIDEO.smallMedia).matches;
  ([['webm', 'video/webm'], ['mp4', 'video/mp4']] as const).forEach(([k, type]) => {
    const s = document.createElement('source'); s.src = (sm ? v.dataset[`${k}Sm`] : v.dataset[k]) ?? ''; s.type = type; v.append(s);
  });
  // a webm the browser cannot decode (some GPU decoders give up on VP9 mid-stream) falls back to the mp4;
  v.addEventListener('error', () => {
    const webm = v.querySelector('source[type="video/webm"]');
    if (!webm) { v.classList.remove('on'); return; }
    webm.remove(); v.load(); v.dispatchEvent(new Event(RETRY));
  });
  v.load();
};

const onFrame = (v: HTMLVideoElement, fn: () => void) => {
  if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(() => fn());
  else (v as HTMLVideoElement).addEventListener('timeupdate', fn, { once: true });
};

const start = (v: HTMLVideoElement, still: () => boolean, failed?: () => void) => {
  load(v);
  v.muted = true;
  v.play().then(() => onFrame(v, () => { if (still()) v.classList.add('on'); })).catch(() => failed?.());
};

const onHidden = (fn: (hidden: boolean) => void): Cleanup => {
  const h = () => fn(document.hidden);
  document.addEventListener('visibilitychange', h);
  return () => document.removeEventListener('visibilitychange', h);
};

export function attachPreview(v: HTMLVideoElement, host: HTMLElement): Cleanup {
  if (!videoAllowed()) return () => {};
  let alive = true, near = false, want = false, timer = 0;
  const play = () => {
    want = true;
    if (!near || document.hidden) return;
    start(v, () => want && alive);
  };
  const stop = (rewind: boolean) => {
    want = false; v.classList.remove('on'); v.pause();
    clearTimeout(timer);
    if (rewind) timer = window.setTimeout(() => { if (!want && v.readyState) v.currentTime = 0; }, VIDEO.rewindMs);
  };
  const offs: Cleanup[] = [];
  const on = <K extends keyof HTMLElementEventMap>(ev: K, fn: () => void) => { host.addEventListener(ev, fn); offs.push(() => host.removeEventListener(ev, fn)); };
  // near: within one screen. The sources are attached only when it plays (some browsers fetch with preload=none)
  const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; if (!near && want) stop(false); }, { rootMargin: VIDEO.near });
  let seen: IntersectionObserver | null = null;
  const touch = !fine(), engagedNow = touch ? whenEngaged() : null; // listen from the start: a scroll before idle counts
  whenIdle().then(() => {
    if (!alive) return;
    io.observe(v);
    if (!touch) {
      on('pointerenter', play); on('pointerleave', () => stop(true));
      on('focusin', () => { if (host.matches(':focus-visible') || host.querySelector(':focus-visible')) play(); });
      on('focusout', () => stop(true));
    } else engagedNow!.then(() => {
      if (!alive) return;
      // touch: one run, no loop; when it ends the cover comes back, and it runs again only after leaving the screen
      let ran = false;
      v.loop = false;
      const ended = () => { ran = true; stop(true); };
      v.addEventListener('ended', ended); offs.push(() => v.removeEventListener('ended', ended));
      seen = new IntersectionObserver(([e]) => {
        if (e.intersectionRatio >= VIDEO.seen) { near = true; if (!ran) play(); }
        else { if (e.intersectionRatio === 0) ran = false; if (want) stop(false); }
      }, { threshold: [0, VIDEO.seen] });
      seen.observe(v);
    });
  });
  offs.push(onHidden(h => { if (h) v.pause(); else if (want) play(); }));
  const retry = () => { if (want) play(); };
  v.addEventListener(RETRY, retry); offs.push(() => v.removeEventListener(RETRY, retry));
  return () => { alive = false; io.disconnect(); seen?.disconnect(); offs.forEach(f => f()); clearTimeout(timer); v.pause(); };
}

export function playViewerFilm(v: HTMLVideoElement): Cleanup {
  const go = () => { v.play().catch(() => { }); };
  load(v);
  v.addEventListener(RETRY, go);
  go();
  return () => { v.removeEventListener(RETRY, go); v.pause(); };
}
