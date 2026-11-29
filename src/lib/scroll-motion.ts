'use client';
import { gsap, ScrollTrigger } from './gsap';
import { ROLLS, SPIN } from '@/constants';

export type ScrollMotion = { spinPage: () => void; stop: () => void };

type Ball = { el: HTMLElement; r: number; x: number; v: number };

export function startScrollMotion(rollsEl: HTMLElement | null): ScrollMotion {
  const spins = new Map<Element, Animation>();
  // a turn runs only while its ring is on screen (a running animation costs a style pass on every frame the page draws)
  // (play() refuses a paused turn running backwards, an infinite one has no end to start from: it resumes forwards and
  const resume = (a: Animation) => { a.playbackRate = 1; a.play(); a.updatePlaybackRate(spin.rate); };
  const seen = new IntersectionObserver(es => es.forEach(e => { const a = spins.get(e.target); if (a) { if (e.isIntersecting) resume(a); else a.pause(); } }));
  const spin = { rate: 1 };
  const setRate = () => spins.forEach(a => a.updatePlaybackRate(spin.rate));
  const turn = (el: Element, deg: number, s: number) => {
    const a = el.animate([{ transform: 'rotate(0deg)' }, { transform: `rotate(${deg}deg)` }], { duration: s * 1000, iterations: Infinity });
    a.updatePlaybackRate(spin.rate);
    spins.set(el, a); seen.observe(el);
  };
  const spinPage = () => {
    spins.forEach((a, el) => { if (!el.isConnected) { a.cancel(); seen.unobserve(el); spins.delete(el); } });
    document.querySelectorAll('.ring').forEach(el => { if (!spins.has(el)) turn(el, 360, SPIN.turnS); });
    document.querySelectorAll('.star svg').forEach(el => { if (!spins.has(el)) turn(el, -360, SPIN.turnS / SPIN.starShare); });
  };
  spinPage();

  const balls: Ball[] = [...(rollsEl?.querySelectorAll<HTMLElement>('.roll') ?? [])]
    .map((el, i) => ({ el, r: el.offsetWidth / 2, x: [-0.2, -0.4, -0.55][i] * innerWidth, v: [900, 700, 820][i] }));
  // a ball's radius follows its CSS size through a ResizeObserver: the ticker never reads layout after writing transforms
  const ro = new ResizeObserver(es => es.forEach(e => {
    const c = balls.find(b => b.el === e.target), w = e.borderBoxSize?.[0]?.inlineSize;
    if (c) c.r = (w ?? (e.target as HTMLElement).offsetWidth) / 2;
  }));
  balls.forEach(b => ro.observe(b.el));
  const shown = matchMedia(ROLLS.shownMedia);
  let push = 0, rolling = false;
  const roll = (_t: number, dt: number) => {
    const d = Math.min(dt, 50) / 1000, W = innerWidth;
    for (const c of balls) {
      c.v += push * (c.r < 20 ? 2.2 : c.r < 30 ? 1.5 : 1) * d * 2.2; c.v *= Math.pow(0.6, d); c.x += c.v * d;
      if (c.x - c.r < 0 && c.v < 0 && c.x > -c.r * 3) { c.x = c.r; c.v = -c.v * 0.75; }
      if (c.x + c.r > W) { c.x = W - c.r; c.v = -Math.abs(c.v) * 0.75; }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j], dist = b.x - a.x, min = a.r + b.r;
      if (Math.abs(dist) < min && a.x > 0 && b.x > 0) {
        const ma = a.r * a.r, mb = b.r * b.r, va = a.v, vb = b.v;
        a.v = (va * (ma - mb) + 2 * mb * vb) / (ma + mb) * 0.9; b.v = (vb * (mb - ma) + 2 * ma * va) / (ma + mb) * 0.9;
        const o = (min - Math.abs(dist)) / 2 * Math.sign(dist || 1); a.x -= o; b.x += o;
      }
    }
    push *= 0.85;
    for (const c of balls) c.el.style.transform = `translateX(${c.x - c.r}px) rotate(${(c.x / c.r) * 57.3}deg)`;
    if (Math.abs(push) < 1 && balls.every(c => Math.abs(c.v) < ROLLS.restSpeed)) { gsap.ticker.remove(roll); rolling = false; }
  };
  const wake = () => { if (!rolling && balls.length && shown.matches) { rolling = true; gsap.ticker.add(roll); } };
  shown.addEventListener('change', wake);

  const st = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => {
    const vel = s.getVelocity();
    push = vel; wake();
    if (!spins.size) return;
    spin.rate = 1 + 4 * Math.min(Math.abs(vel) / 260, 9) * Math.sign(vel || 1); setRate();
    gsap.to(spin, { rate: 1, duration: SPIN.easeS, ease: 'expo.out', overwrite: true, onUpdate: setRate });
  } });
  wake();

  return {
    spinPage,
    stop: () => {
      st.kill(); ro.disconnect(); shown.removeEventListener('change', wake);
      gsap.ticker.remove(roll); gsap.killTweensOf(spin);
      seen.disconnect(); spins.forEach(a => a.cancel()); spins.clear();
    },
  };
}

export function keepRollsClear(rollsEl: HTMLElement): () => void {
  const near = new Set<Element>();
  let io: IntersectionObserver | null = null, rz = 0;
  const watch = () => {
    io?.disconnect(); near.clear();
    io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) near.add(e.target); else near.delete(e.target); });
      rollsEl.classList.toggle('away', near.size > 0);
    }, { rootMargin: `-${Math.max(0, innerHeight - ROLLS.band)}px 0px 0px 0px` });
    document.querySelectorAll(ROLLS.avoid).forEach(el => io!.observe(el));
  };
  watch();
  const onResize = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(watch); };
  addEventListener('resize', onResize);
  return () => { io?.disconnect(); removeEventListener('resize', onResize); cancelAnimationFrame(rz); };
}
