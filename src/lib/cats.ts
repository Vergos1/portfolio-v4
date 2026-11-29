'use client';
import type MatterJS from 'matter-js';
import { prefersReduced, finePointer } from './env';

const BACK3 = 'cubic-bezier(.34,1.85,.64,1)', BACK2 = 'cubic-bezier(.34,1.56,.64,1)', IN2 = 'cubic-bezier(.55,.085,.68,.53)';
import { loadMatter, type Matter } from './gsap.lazy';
import { MEMES_PATH, MEME, RAIN_POOL, RAIN_COUNT, RAIN_MS, TOAST_BOX_ID } from '@/constants';
import type { Toast } from '@/types';

export const memeSrc = (n: string) => `${MEMES_PATH}/${n}.jpg`;
export const catsOff = () => typeof document !== 'undefined' && document.documentElement.classList.contains('memes-off');
export const isCvPage = () => typeof document !== 'undefined' && !!document.querySelector('.no-cats');
const noCats = () => catsOff() || isCvPage();

const ahead = new Map<string, HTMLImageElement>();
export function warmMeme(n: string): () => void {
  const fetchNow = () => {
    const held = ahead.get(n);
    if (noCats() || !navigator.onLine || (held && (held.naturalWidth || !held.complete))) return;
    const img = new Image();
    img.fetchPriority = 'low'; img.decoding = 'async'; img.src = memeSrc(n);
    ahead.set(n, img);
  };
  let idle = 0, timer: ReturnType<typeof setTimeout> | undefined;
  const later = () => {
    if ('requestIdleCallback' in window) idle = requestIdleCallback(fetchNow, { timeout: 4000 });
    else timer = setTimeout(fetchNow, 1000);
  };
  if (document.readyState === 'complete') later(); else addEventListener('load', later, { once: true });
  return () => { removeEventListener('load', later); if (idle) cancelIdleCallback(idle); clearTimeout(timer); };
}

let current: HTMLElement | null = null;
let timer = 0;
export function toast(o: Toast) {
  const anim = !prefersReduced();
  clearTimeout(timer);
  const hide = () => {
    const el = current; if (!el) return; current = null;
    if (!anim) { el.remove(); return; }
    el.getAnimations().forEach(a => a.cancel());
    el.animate([{ transform: 'translateY(0) rotate(-2deg)', opacity: 1 }, { transform: 'translateY(70px) rotate(8deg)', opacity: 0 }], { duration: 300, easing: IN2, fill: 'forwards' }).onfinish = () => el.remove();
  };
  if (current && current.dataset.text === o.text) {
    if (anim) current.animate([{ transform: 'scale(1.06) rotate(-2deg)' }, { transform: 'scale(1) rotate(-2deg)' }], { duration: 300, easing: BACK3, fill: 'forwards' });
    timer = window.setTimeout(hide, o.ms || 2500); return;
  }
  const swap = !!current;
  if (current) { current.getAnimations().forEach(a => a.cancel()); current.remove(); current = null; }
  // the live region is in the document from the start (SiteDocument): only a region screen readers already know
  // announces its first message; it is made here only as a fallback
  let box = document.getElementById(TOAST_BOX_ID);
  if (!box) {
    box = document.createElement('div'); box.id = TOAST_BOX_ID; box.className = 'toastbox';
    box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box);
  }
  const pic = o.img && !noCats();
  box.innerHTML = '';
  const el = document.createElement('div'); el.className = 'toast' + (pic ? ' pic' : '');
  const tape = document.createElement('span'); tape.className = 'tape'; tape.setAttribute('aria-hidden', 'true'); el.appendChild(tape);
  if (pic) { const im = document.createElement('img'); im.src = memeSrc(o.img!); im.alt = ''; el.appendChild(im); }
  const p = document.createElement('p'); p.textContent = o.text; el.appendChild(p);
  el.dataset.text = o.text;
  box.appendChild(el); current = el;
  if (anim) {
    if (swap) el.animate([{ transform: 'scale(.9) rotate(-5deg)' }, { transform: 'scale(1) rotate(-2deg)' }], { duration: 300, easing: BACK3, fill: 'forwards' });
    else el.animate([{ transform: 'translateY(90px) rotate(-10deg)', opacity: 0 }, { transform: 'translateY(0) rotate(-2deg)', opacity: 1 }], { duration: 450, easing: BACK2, fill: 'forwards' });
  }
  timer = window.setTimeout(hide, o.ms || 2500);
}

let raining: { end: () => void } | null = null;
let pending = false;
export const endRain = () => raining?.end();

export function catRain(texts: { eggToast: string; eggReduce: string }) {
  if (noCats() || raining || pending) return;
  if (prefersReduced()) { toast({ img: MEME.rainReduced, text: texts.eggReduce, ms: 3500 }); return; }
  pending = true;
  loadMatter().then(M => { pending = false; if (!noCats() && !raining) rain(M, texts); }, () => { pending = false; });
}

function rain(Matter: Matter, texts: { eggToast: string; eggReduce: string }) {
  const { Engine, Runner, Bodies, Composite, Constraint } = Matter;
  const W = innerWidth, H = innerHeight, size = Math.round(Math.min(150, Math.max(84, W / 11)));
  const engine = Engine.create({ gravity: { x: 0, y: 1, scale: 0.001 }, positionIterations: 14, velocityIterations: 10 }), runner = Runner.create(), st = { isStatic: true };
  Composite.add(engine.world, [Bodies.rectangle(W / 2, H + 40, W * 3, 80, st), Bodies.rectangle(-40, H / 2, 80, H * 4, st), Bodies.rectangle(W + 40, H / 2, 80, H * 4, st)]);
  const layer = document.createElement('div'); layer.className = 'catrain'; layer.setAttribute('aria-hidden', 'true'); document.body.appendChild(layer);
  type B = MatterJS.Body & { el: HTMLImageElement };
  const bodies: B[] = [], n = finePointer() ? RAIN_COUNT.fine : RAIN_COUNT.touch;
  const pick = RAIN_POOL.slice().sort(() => Math.random() - 0.5).slice(0, n);
  for (let i = 0; i < n; i++) {
    const el = document.createElement('img'); el.src = memeSrc(pick[i]); el.alt = ''; el.className = 'rc'; el.draggable = false;
    el.style.width = el.style.height = size + 'px'; layer.appendChild(el);
    const b = Bodies.rectangle(size / 2 + Math.random() * (W - size), -size - i * size * 0.6, size, size,
      { chamfer: { radius: 4 }, restitution: 0.35, friction: 0.3, angle: (Math.random() - 0.5) * 1.2 }) as B;
    b.el = el; bodies.push(b);
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      const c = Constraint.create({ pointA: { x: e.clientX, y: e.clientY }, bodyB: b, pointB: { x: 0, y: 0 }, stiffness: 0.08, damping: 0.1, length: 0 });
      Composite.add(engine.world, c);
      const mv = (ev: PointerEvent) => { c.pointA = { x: ev.clientX, y: ev.clientY }; };
      const up = () => { Composite.remove(engine.world, c); el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
      el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }
  Composite.add(engine.world, bodies);
  Runner.run(runner, engine);
  let alive = true;
  const draw = () => { if (!alive) return; for (const b of bodies) b.el.style.transform = `translate(${b.position.x - size / 2}px,${b.position.y - size / 2}px) rotate(${b.angle}rad)`; requestAnimationFrame(draw); };
  draw();
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') end(); };
  const end = () => {
    if (!alive) return; alive = false; clearTimeout(timer); removeEventListener('keydown', esc);
    const fin = () => { Runner.stop(runner); Composite.clear(engine.world, false); Engine.clear(engine); layer.remove(); raining = null; };
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: 'cubic-bezier(.25,.46,.45,.94)', fill: 'forwards' }).onfinish = fin;
  };
  const timer = setTimeout(end, RAIN_MS);
  addEventListener('keydown', esc);
  raining = { end };
  toast({ text: texts.eggToast, ms: 3500 });
}
