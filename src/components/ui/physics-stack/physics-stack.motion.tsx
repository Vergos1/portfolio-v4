'use client';
import type MatterJS from 'matter-js';
import { finePointer, prefersReduced, loadMatter, type Matter } from '@/lib';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { STACK_CEILING_AFTER } from '@/constants';
import { usePressReveal } from '@/hooks/use-press-reveal';
import { grabWithMouse } from './physics-stack.mouse';

export function PhysicsStackMotion({ box }: { box: HTMLDivElement }) {
  usePressReveal(() => {
    if (prefersReduced()) return;
    const el = box;
    el.classList.add('armed'); // the still rows hide until the labels drop in (CSS .phys.armed:not(.live))
    let stop: (() => void) | null = null;
    const start = (Matter: Matter) => {
      if (stop) return;
      const { Engine, Bodies, Composite, Body } = Matter;
      const items = gsap.utils.toArray<HTMLElement>('.dymo', el);
      const sizes = items.map(c => [c.offsetWidth, c.offsetHeight]);
      el.classList.add('live');
      const W = el.clientWidth, H = el.clientHeight;
      // sleeping: labels at rest cost nothing (no step work, no style writes); a toss or a grab wakes them (Matter's Sleeping)
      const engine = Engine.create({ gravity: { x: 0, y: 1.2, scale: 0.001 }, positionIterations: 14, velocityIterations: 10, enableSleeping: true }), st = { isStatic: true };
      Composite.add(engine.world, [
        Bodies.rectangle(W / 2, H + 40, W * 3, 80, st), Bodies.rectangle(-40, H / 2, 80, H * 4, st), Bodies.rectangle(W + 40, H / 2, 80, H * 4, st),
      ]);
      type B = MatterJS.Body & { el: HTMLElement; w: number; h: number };
      const bodies = items.map((c, i) => {
        const [w, h] = sizes[i];
        // a tight band just above the box: all labels are in within half a second
        const b = Bodies.rectangle(gsap.utils.random(w / 2, Math.max(w / 2 + 1, W - w / 2)), -h - i * 18 - gsap.utils.random(0, 40), w, h,
          { chamfer: { radius: 2 }, restitution: 0.25, friction: 0.35, angle: gsap.utils.random(-0.4, 0.4) }) as B;
        b.el = c; b.w = w; b.h = h; return b;
      });
      Composite.add(engine.world, bodies);
      const offs: (() => void)[] = [];
      if (finePointer()) offs.push(grabWithMouse(Matter, engine, el));
      else {
        const onTap = (e: MouseEvent) => {
          const r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
          for (const b of bodies) { const dx = b.position.x - x, dy = b.position.y - y, dd = Math.hypot(dx, dy) || 1; if (dd < 180) Body.applyForce(b, b.position, { x: dx / dd * 0.02 * b.w / 80, y: -0.05 * b.w / 80 }); }
        };
        el.addEventListener('click', onTap);
        offs.push(() => el.removeEventListener('click', onTap));
      }
      // stepped from the GSAP ticker (Matter's documented manual stepping, delta clamped to one 60 fps frame), not a Runner:
      // a Runner keeps its own requestAnimationFrame loop alive even while paused off screen
      const place = (b: B) => { b.el.style.transform = `translate(${b.position.x - b.w / 2}px,${b.position.y - b.h / 2}px) rotate(${b.angle}rad)`; };
      const draw = (_t?: number, dt = 1000 / 60) => {
        Engine.update(engine, Math.min(dt, 1000 / 60));
        for (const b of bodies) if (!b.isSleeping) place(b);
      };
      bodies.forEach(place);
      gsap.ticker.add(draw);
      let running = true;
      // the labels move only while the box is on screen and the tab is visible: the step and the drawing leave the ticker. Matter arrives asynchronously, so the visitor may have
      const r0 = el.getBoundingClientRect();
      let onScreen = r0.bottom > 0 && r0.top < innerHeight;
      const run = () => {
        const go = onScreen && !document.hidden;
        if (go === running) return;
        running = go;
        if (go) gsap.ticker.add(draw); else gsap.ticker.remove(draw);
      };
      document.addEventListener('visibilitychange', run);
      offs.push(() => document.removeEventListener('visibilitychange', run));
      // once the labels are in, a ceiling just above the box: a fast scroll still tosses them, but never far out of sight
      let ceiling = 0;
      const closeCeiling = () => { // only once every label is inside, so none is shut out
        if (bodies.every(b => b.position.y - b.h / 2 > -10)) Composite.add(engine.world, Bodies.rectangle(W / 2, -60, W * 3, 80, st));
        else ceiling = window.setTimeout(closeCeiling, 400);
      };
      ceiling = window.setTimeout(closeCeiling, STACK_CEILING_AFTER);
      offs.push(() => window.clearTimeout(ceiling));
      const toss = ScrollTrigger.create({
        trigger: el, start: 'top bottom', end: 'bottom top',
        // the same range as «on screen», updated with the scroll itself: a jump away pauses the labels on that very frame
        // (the observer below answers a few frames later, long enough for a fast scroll to toss them out of sight)
        onToggle: s => { onScreen = s.isActive; run(); },
        onUpdate: s => { const v = s.getVelocity(); if (Math.abs(v) > 1600) for (const b of bodies) Body.applyForce(b, b.position, { x: gsap.utils.random(-0.01, 0.01) * b.w / 60, y: -Math.min(Math.abs(v), 4000) / 4000 * 0.03 * b.w / 60 }); },
      });
      // on screen = really visible (IntersectionObserver), so no stale scroll position can keep it paused
      const seen = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; run(); });
      seen.observe(el); offs.push(() => seen.disconnect());
      run();
      stop = () => {
        gsap.ticker.remove(draw); toss.kill(); offs.forEach(off => off());
        Composite.clear(engine.world, false); Engine.clear(engine);
        el.classList.remove('live'); items.forEach(i => { i.style.transform = ''; });
      };
    };
    // Matter.js is a lazy chunk, fetched when the box is a screen away (not on idle: the stack is far down the page and
    let dead = false, visible = false, matter: Matter | null = null;
    const onScreenNow = () => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
    const go = () => { if (!dead && visible && matter && !document.hidden && onScreenNow()) { enter.disconnect(); document.removeEventListener('visibilitychange', go); start(matter); } };
    document.addEventListener('visibilitychange', go);
    const fetchMatter = () => loadMatter().then(m => { matter = m; go(); }, () => { el.classList.remove('armed'); });
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); fetchMatter(); } }, { rootMargin: '100% 0px 100% 0px' });
    const enter = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) { if (matter) go(); else fetchMatter(); }
    }, { rootMargin: '0px 0px -25% 0px' });
    near.observe(el); enter.observe(el);
    return () => { dead = true; near.disconnect(); enter.disconnect(); document.removeEventListener('visibilitychange', go); stop?.(); el.classList.remove('armed'); };
  }, { scope: { current: box }, dependencies: [box] });
  return null;
}
