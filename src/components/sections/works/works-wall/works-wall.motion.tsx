'use client';
import { Flip } from 'gsap/Flip';
import { prefersReduced, finePointer, inPlainView } from '@/lib';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { usePressReveal } from '@/hooks/use-press-reveal';
import { WORKS_MOTION } from '@/constants';
import { layout, isOff, OFF } from './works-wall.layout';

const { revealLine: REVEAL_LINE, glide: GLIDE, stampLine: STAMP_LINE, stampDelay: STAMP_DELAY } = WORKS_MOTION;
const pad = (v: number) => String(v).padStart(2, '0');

export function WorksWallMotion({ root }: { root: HTMLDivElement }) {
  usePressReveal((contextSafe, { late }) => {
    gsap.registerPlugin(Flip);
    const el = root;
    const btns = [...el.querySelectorAll<HTMLButtonElement>('.filters button')];
    const cards = [...el.querySelectorAll<HTMLElement>('.wcard')];
    const wall = el.querySelector<HTMLElement>('.wall')!;
    const count = el.querySelector<HTMLElement>('.cnt b')!, word = el.querySelector<HTMLElement>('.cnt span')!;
    const forms = JSON.parse(count.parentElement!.dataset.forms!) as Record<string, string>, plural = new Intl.PluralRules(document.documentElement.lang);
    const reduce = prefersReduced(), fine = finePointer();
    let cur = 'all', flip: gsap.core.Timeline | undefined, counter: gsap.core.Tween | undefined;
    const revealed = new Set<HTMLElement>();
    const triggers = new Map<HTMLElement, ScrollTrigger>();
    const markRevealed = (c: HTMLElement) => { revealed.add(c); triggers.get(c)?.kill(); triggers.delete(c); };
    const stamps = new Map<HTMLElement, () => void>();
    const landStamp = (c: HTMLElement) => { const land = stamps.get(c); stamps.delete(c); land?.(); };

    const setCount = (to: number) => {
      word.textContent = forms[plural.select(to)];
      // the same number again (one bot, one site…) is no news: it stays put instead of jumping
      if (Number(count.textContent) === to && !counter?.isActive()) return;
      if (reduce) { count.textContent = pad(to); return; }
      counter?.kill();
      const o = { v: Number(count.textContent) };
      counter = gsap.to(o, { v: to, duration: 0.5, ease: 'power2.out', onUpdate: () => { count.textContent = pad(Math.round(o.v)); } });
      gsap.fromTo(count, { rotation: -8, scale: 1.25 }, { rotation: 0, scale: 1, duration: 0.6, ease: 'back.out(3)', overwrite: true });
    };

    const apply = (f: string) => {
      if (f === cur) return; cur = f;
      btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.f === f)));
      const h0 = wall.getBoundingClientRect().height;
      // while the new layout is measured and Flip lifts the cards off the wall, a margin keeps the page as long as it is:
      // a page cut short even for a moment clamps the scroll, and deep down the wall the view would jump
      if (!reduce) wall.style.marginBottom = `${h0}px`;
      if (flip && flip.progress() < 1) cards.forEach(c => { if (isOff(c) && getComputedStyle(c).display !== 'none') c.classList.remove(OFF); });
      const state = reduce ? null : Flip.getState(cards, { props: 'opacity' });
      cards.forEach(c => c.classList.toggle(OFF, !(f === 'all' || c.dataset.type === f)));
      layout(cards);
      const vis = cards.filter(c => !isOff(c));
      setCount(vis.length);
      if (!state) { ScrollTrigger.refresh(); return; }
      const h1 = wall.getBoundingClientRect().height;
      let cut = false; // a newer click took over this flip: that one measures and refreshes when it is done
      flip = Flip.from(state, {
        duration: GLIDE, ease: 'zine', absolute: true, stagger: 0.04,
        // Flip puts absolute cards into their slots with x/y, so the enter/leave offsets are relative to that
        onEnter: els => gsap.from(els, { opacity: 0, scale: 0.6, rotation: () => gsap.utils.random(-14, 14), y: '+=60', duration: 0.7, ease: 'back.out(1.6)', stagger: 0.05 }),
        // Flip gives a leaving card back its place but not its opacity: one still coming on or falling off goes on from where it was
        onLeave: els => gsap.fromTo(els, { opacity: (_i: number, el: Element) => state.getProperty(el, 'opacity') },
          { opacity: 0, scale: 0.7, rotation: () => gsap.utils.random(-20, 20), y: '+=40', duration: 0.35, ease: 'power2.in' }),
        onInterrupt: () => { cut = true; },
      });
      // absolute cards no longer hold the wall open: it keeps the height it has on screen and follows them to the new one.
      // One box over cards that are all out of the flow: the section below moves, nothing inside the wall is laid out again,
      // It clips them top and bottom with overflow, not clip-path: a card outside it then neither covers the section below
      // The start height is set here, not as a tween's from value: GSAP lifts a from value off for a moment when the tween
      const end = flip.duration();
      wall.style.height = `${h0}px`; wall.style.overflowY = 'clip';
      wall.style.removeProperty('margin-bottom');
      flip.to(wall, { height: h1, duration: Math.min(GLIDE, end), ease: 'zine' }, 0).call(() => {
        gsap.set(wall, { clearProps: 'height' }); wall.style.removeProperty('overflow-y');
        if (cut) return;
        vis.forEach(c => {
          if (!revealed.has(c) && c.getBoundingClientRect().top < window.innerHeight * REVEAL_LINE) markRevealed(c);
          const nda = c.querySelector('.nda');
          if (nda && stamps.has(c) && nda.getBoundingClientRect().top < window.innerHeight * STAMP_LINE) landStamp(c);
        });
        ScrollTrigger.refresh();
      }, undefined, end);
    };
    const offs: (() => void)[] = [];
    btns.forEach(b => {
      const fn = contextSafe(() => {
        apply(b.dataset.f!);
        if (!reduce) gsap.fromTo(b, { scale: 0.9 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1,.4)' });
      });
      b.addEventListener('click', fn); offs.push(() => b.removeEventListener('click', fn));
    });

    if (reduce) return () => offs.forEach(f => f());

    if (!late) gsap.from(btns, { y: -40, rotation: () => gsap.utils.random(-25, 25), opacity: 0, duration: 0.7, ease: 'back.out(2)', stagger: 0.06, delay: 0.5 });
    if (!late) gsap.from(el.querySelector('.wbar .cnt'), { xPercent: -100, duration: 0.8, delay: 0.35 });

    // Not `once`: a print that was filtered out when its trigger fired keeps the trigger for later.
    if (late) cards.filter(inPlainView).forEach(c => markRevealed(c));
    const batch = ScrollTrigger.batch(cards, {
      start: `top ${REVEAL_LINE * 100}%`,
      onEnter: els => {
        const fresh = (els as HTMLElement[]).filter(c => !isOff(c) && !revealed.has(c));
        if (flip && flip.progress() < 1) { fresh.forEach(c => markRevealed(c)); return; }
        fresh.forEach((c, i) => {
          const pr = c.querySelector('.pr'), cv = c.querySelector('.cv'), img = c.querySelectorAll('.cv img, .cv .pv'), tape = c.querySelector('.tape');
          markRevealed(c);
          gsap.timeline({ delay: i * 0.1 })
            .from(pr, { y: 120, rotation: gsap.utils.random(-9, 9), opacity: 0, duration: 0.9, ease: 'back.out(1.4)' })
            .from(cv, { clipPath: 'inset(0 0 100% 0)', duration: 0.9 }, '-=.6')
            .from(img, { scale: 1.3, duration: 1.4, ease: 'power3.out' }, '<')
            .from(tape, { scaleX: 0, rotation: '-=40', duration: 0.4, ease: 'back.out(3)' }, '-=1.1')
            .from(c.querySelectorAll('.bd > *'), { y: 18, opacity: 0, duration: 0.5, stagger: 0.05, ease: 'power3.out' }, '-=.9');
        });
      },
    });
    cards.forEach((c, i) => triggers.set(c, batch[i]));
    cards.forEach(c => gsap.fromTo(c.querySelectorAll('.cv img, .cv .pv'), { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: true } }));

    // NDA stamp lands last, STAMP_DELAY s after it crosses STAMP_LINE of the viewport. A print that is off the wall then
    el.querySelectorAll<HTMLElement>('.wcard .nda').forEach(s => {
      const c = s.closest<HTMLElement>('.wcard')!;
      const land = gsap.from(s, { scale: 2.6, rotation: -30, opacity: 0, duration: 0.35, ease: 'power4.in', delay: STAMP_DELAY, paused: true });
      const st = ScrollTrigger.create({ trigger: s, start: `top ${STAMP_LINE * 100}%`, onToggle: self => { if (self.isActive && !isOff(c)) landStamp(c); } });
      stamps.set(c, () => { st.kill(); land.restart(true); });
    });

    const peek = el.querySelector<HTMLElement>('.peek');
    if (fine && peek) {
      const qx = gsap.quickTo(peek, 'x', { duration: 0.35, ease: 'power3' }), qy = gsap.quickTo(peek, 'y', { duration: 0.35, ease: 'power3' });
      cards.forEach(c => {
        const enter = () => gsap.to(peek, { opacity: 1, scale: 1, rotation: -6, duration: 0.25, ease: 'back.out(3)' });
        const leave = () => gsap.to(peek, { opacity: 0, scale: 0.6, rotation: 0, duration: 0.2 });
        const move = (e: PointerEvent) => { qx(e.clientX + 18); qy(e.clientY + 18); };
        c.addEventListener('pointerenter', enter); c.addEventListener('pointerleave', leave); c.addEventListener('pointermove', move);
        offs.push(() => { c.removeEventListener('pointerenter', enter); c.removeEventListener('pointerleave', leave); c.removeEventListener('pointermove', move); });
      });
    }
    return () => offs.forEach(f => f());
  }, { scope: { current: root }, dependencies: [root] });
  return null;
}
