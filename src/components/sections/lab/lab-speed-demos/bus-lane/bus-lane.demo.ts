import { gsap } from '@/lib/gsap';
import { LAB_BUS_LANE as C } from '@/constants';
import type { LabDemoModule } from '@/types';
import { makeMeter } from './bus-lane.meter';

type Widget = { i: number; el: HTMLButtonElement; ms: number; every: number; r: number; name: string; timer: number; say: number };

const LOAF = (() => { try { return PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'); } catch { return false; } })();
const spin = (ms: number) => { const end = performance.now() + ms; while (performance.now() < end) { } };
const SCROLL_KEYS = ['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' '];

export const busLane: LabDemoModule = {
  mount(ctx) {
    const { root, reduced } = ctx;
    const gx = gsap.context(() => {}, root), moving = !reduced;
    const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const stage = q('.stage'), snapshot = stage.innerHTML;
    const addBtn = q('#d10b'), stopBtn = q('#d10c'), clearBtn = q('#d10clear');
    const slots = [...root.querySelectorAll<HTMLElement>('.shoulder .slot:not(.clr)')], road = q('.road'), lane1 = q('.l1');
    const car1 = q('.l1 .car'), car2 = q('.l2 .car'), metroJs = q('.metro.js i b'), metroCss = q('.metro.css');
    const canvas = q<HTMLCanvasElement>('.graph canvas'), mcap = q('.mcap'), box = q('.readout'), fpsB = q('.fps b'), fpsL = q('.fps span');
    const longEl = q('[data-k="long"]'), loafEl = q('[data-k="loaf"]'), baseEl = q('[data-k="base"]'), chip = q('.scrollchip');
    const ac = new AbortController();
    const on = <E extends Event>(el: EventTarget, ev: string, fn: (e: E) => void) => el.addEventListener(ev, fn as EventListener, { signal: ac.signal });
    let win: AbortController | null = null;

    let running = false, stopped = false, inView = false, scrolling = false;
    let anim: Animation | null = null, tween: gsap.core.Tween | null = null, built = 0, roT = 0, quietT = 0, idleT = 0, metroT = 0, metroOn = false;
    let last: { fps: number | null; longest: number } = { fps: null, longest: 0 };
    const widgets: Widget[] = [];
    if (!LOAF) loafEl.hidden = true;

    let loafPo: PerformanceObserver | null = null, loafs: [number, number][] = [];
    const loafSum = () => { const now = performance.now(); loafs = loafs.filter(([t]) => t > now - C.WINDOW); return loafs.reduce((s, [, b]) => s + b, 0); };
    const loafOn = () => {
      if (!LOAF || loafPo) return;
      loafPo = new PerformanceObserver(l => l.getEntries().forEach(e => loafs.push([e.startTime, (e as PerformanceEntry & { blockingDuration: number }).blockingDuration])));
      loafPo.observe({ type: 'long-animation-frame' });
    };
    const loafOff = () => { if (loafPo) { loafPo.disconnect(); loafPo = null; } };
    const mono = getComputedStyle(document.documentElement).getPropertyValue('--mono').trim() || 'ui-monospace, monospace';
    const meter = makeMeter(canvas, { locale: ctx.locale, reduced, mono }, r => {
      last = r;
      if (r.fps != null) { fpsB.textContent = String(r.fps); fpsL.textContent = ctx.t('d10fps', { n: r.fps }); box.classList.toggle('slow', r.fps < C.SLOW); }
      longEl.textContent = ctx.t('d10long', { ms: Math.round(r.longest) });
      if (LOAF) loafEl.textContent = ctx.t('d10loaf', { ms: Math.round(loafSum()) });
      if (r.rate) {
        baseEl.textContent = ctx.t('d10base', { n: r.rate }); baseEl.classList.remove('nb');
        if (reduced) mcap.textContent = ctx.t('d10strip', { n: r.rate });
      }
    });

    const halt = () => { if (anim) anim.pause(); if (tween) tween.pause(); };
    const build = () => {
      if (reduced) return;
      const wl = lane1.clientWidth, wc = Math.max(car1.offsetWidth, car2.offsetWidth), dur = (wl + wc) / C.SPEED;
      const p = anim && anim.effect ? (Number(anim.currentTime) || 0) / (Number(anim.effect.getTiming().duration) || 1) % 1 : wc / (wl + wc);
      if (anim) anim.cancel();
      if (tween) tween.kill();
      built = wl;
      anim = car2.animate([{ transform: `translateX(${-wc}px)` }, { transform: `translateX(${wl}px)` }], { duration: dur * 1000, iterations: Infinity, easing: 'linear' });
      anim.currentTime = p * dur * 1000;
      gx.add(() => { tween = gsap.fromTo(car1, { x: -wc }, { x: wl, duration: dur, ease: 'none', repeat: -1 }); tween.time(p * dur); });
      if (!running || stopped) halt();
    };
    const go = () => { if (reduced) return; if (!anim || built !== lane1.clientWidth) build(); else { anim.play(); if (tween) tween.resume(); } };
    const ro = new ResizeObserver(() => { clearTimeout(roT); roT = window.setTimeout(() => { meter.size(); if (running && anim) build(); }, C.RESIZE); });
    ro.observe(road); ro.observe(canvas);

    const metroStart = () => {
      if (!reduced || stopped || !running || (!widgets.length && !root.classList.contains('rmon'))) return;
      root.classList.add('rmon'); metroCss.classList.add('run');
      if (!metroT) metroT = window.setInterval(() => { metroOn = !metroOn; metroJs.style.opacity = metroOn ? '1' : '0'; }, C.METRO);
    };
    const metroStop = () => { metroCss.classList.remove('run'); clearInterval(metroT); metroT = 0; };

    const gate = () => {
      const open = running && inView && !document.hidden && !scrolling && !stopped;
      widgets.forEach(w => {
        if (open && !w.timer) w.timer = window.setInterval(() => spin(w.ms), w.every);
        else if (!open && w.timer) { clearInterval(w.timer); w.timer = 0; }
      });
      chip.hidden = !(scrolling && widgets.length && running && inView && !stopped);
    };
    const vio = new IntersectionObserver(es => {
      const e = es[es.length - 1], rootH = e.rootBounds ? e.rootBounds.height : innerHeight;
      inView = e.isIntersecting && e.intersectionRect.height >= C.VISIBLE * Math.min(e.boundingClientRect.height, rootH) - 1;
      gate();
    }, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1] });
    vio.observe(stage);
    const scrolled = () => {
      scrolling = true; gate();
      clearTimeout(quietT); quietT = window.setTimeout(() => { scrolling = false; gate(); }, C.SCROLL_QUIET); // Lenis runs on the main thread too
    };
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as Element | null;
      if (SCROLL_KEYS.includes(e.key) && !(e.key === ' ' && t && t.closest && t.closest('button,a,input,textarea,select,[contenteditable]'))) scrolled();
    };
    const winOn = () => {
      if (win) return; win = new AbortController(); const o = { passive: true, signal: win.signal };
      addEventListener('wheel', scrolled, o); addEventListener('touchmove', scrolled, o); addEventListener('scroll', scrolled, o); addEventListener('keydown', onKey, o);
    };
    const winOff = () => { if (win) { win.abort(); win = null; } clearTimeout(quietT); scrolling = false; };

    const update = () => {
      root.dataset.widgets = String(widgets.length);
      if (widgets.length >= C.WIDGETS.length) { addBtn.setAttribute('aria-disabled', 'true'); addBtn.title = ctx.t('d10full'); }
      else { addBtn.removeAttribute('aria-disabled'); addBtn.removeAttribute('title'); }
      clearBtn.hidden = widgets.length < 2;
    };
    const armIdle = () => { clearTimeout(idleT); if (widgets.length && running) idleT = window.setTimeout(peelAll, C.IDLE_PEEL); };
    const peel = (w: Widget) => {
      clearInterval(w.timer); w.timer = 0; clearTimeout(w.say);
      const el = w.el; el.inert = true; el.setAttribute('aria-hidden', 'true');
      if (moving) gx.add(() => gsap.to(el, { rotation: w.r + 20, y: 40, opacity: 0, duration: 0.3, ease: 'power2.in', onComplete: () => el.remove() }));
      else el.remove();
    };
    const add = () => {
      if (widgets.length >= C.WIDGETS.length) return;
      const i = C.WIDGETS.findIndex((_, j) => !widgets.some(w => w.i === j));
      const meta = ((ctx.raw('d10widgets') as { name: string; cost: string }[]) || [])[i] || { name: '', cost: '' };
      const el = document.createElement('button');
      el.type = 'button'; el.className = 'stk10 f' + (i % C.FILLS);
      el.setAttribute('aria-label', ctx.t('d10remove', { name: meta.name }));
      el.innerHTML = '<b></b><small></small>'; el.firstChild!.textContent = meta.name; el.lastChild!.textContent = meta.cost;
      const w: Widget = { i, el, ms: C.WIDGETS[i][0], every: C.WIDGETS[i][1], r: +(Math.random() * 12 - 6).toFixed(1), name: meta.name, timer: 0, say: 0 };
      slots[i].appendChild(el);
      widgets.push(w); widgets.sort((a, b) => a.i - b.i);
      if (moving) gx.add(() => gsap.fromTo(el, { scale: 2.2, rotation: -30, opacity: 0 }, { scale: 1, rotation: w.r, opacity: 1, duration: 0.35, ease: 'power4.in' }));
      else el.style.transform = `rotate(${w.r}deg)`;
      on<MouseEvent>(el, 'click', e => remove(w, e.detail === 0));
      on<KeyboardEvent>(el, 'keydown', e => { if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(w, true); } });
      update(); gate(); metroStart(); armIdle();
      w.say = window.setTimeout(() => ctx.announce(ctx.t('d10liveAdd', { name: w.name, fps: last.fps == null ? 0 : last.fps, ms: Math.round(last.longest) })), C.SAY_AFTER);
    };
    const remove = (w: Widget, keyboard: boolean) => {
      const idx = widgets.indexOf(w); if (idx < 0) return;
      widgets.splice(idx, 1);
      if (keyboard || document.activeElement === w.el) { const next = widgets[idx] || widgets[idx - 1]; (next ? next.el : addBtn).focus(); }
      peel(w); update(); gate(); armIdle();
      ctx.announce(ctx.t('d10liveRemove', { name: w.name, n: widgets.length }));
    };
    const removeAll = () => {
      if (widgets.some(w => w.el === document.activeElement) || document.activeElement === clearBtn) addBtn.focus();
      widgets.splice(0).forEach(peel); update(); gate(); clearTimeout(idleT);
    };
    const peelAll = () => { if (!widgets.length) return; removeAll(); ctx.announce(ctx.t('d10livePeel')); };

    on(addBtn, 'click', () => { if (addBtn.getAttribute('aria-disabled') !== 'true') add(); });
    on(clearBtn, 'click', () => {
      removeAll();
      if (anim) anim.currentTime = 0;
      if (tween) tween.time(0);
      ctx.announce(ctx.t('d10liveClear'));
    });
    on(stopBtn, 'click', () => {
      stopped = !stopped;
      stopBtn.setAttribute('aria-pressed', String(stopped)); root.dataset.stopped = String(stopped);
      if (stopped) { halt(); meter.stop(); metroStop(); ctx.announce(ctx.t('d10liveStop')); }
      else { if (running) { go(); meter.start(false); loafOn(); metroStart(); } ctx.announce(ctx.t('d10liveGo')); }
      gate();
    });
    on(root, 'pointerdown', armIdle); on(root, 'keydown', armIdle);
    on(document, 'visibilitychange', gate);

    const pause = () => {
      if (!running) return;
      running = false; halt(); meter.stop(); loafOff(); metroStop(); winOff(); clearTimeout(idleT); gate();
    };
    return {
      pause,
      resume() {
        if (running) return;
        running = true; winOn();
        if (!stopped) { go(); meter.start(!widgets.length); loafOn(); metroStart(); }
        gate(); armIdle();
      },
      destroy() {
        pause();
        if (anim) anim.cancel();
        if (tween) tween.kill();
        widgets.splice(0).forEach(w => { clearInterval(w.timer); clearTimeout(w.say); });
        clearTimeout(roT); ro.disconnect(); vio.disconnect(); meter.destroy(); ac.abort();
        gx.revert();
        stage.innerHTML = snapshot;
        root.classList.remove('rmon'); root.dataset.widgets = '0'; root.dataset.stopped = 'false';
        addBtn.removeAttribute('aria-disabled'); addBtn.removeAttribute('title'); stopBtn.setAttribute('aria-pressed', 'false');
      },
    };
  },
};
