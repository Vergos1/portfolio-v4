'use client';
import type { Draggable } from 'gsap/Draggable';
import { gsap, ScrollTrigger, prefersReduced, finePointer } from './gsap';
import { loadDraggable, loadDrawSVG } from './gsap.lazy';
import { toast } from './cats';
import { getLenis } from './lenis';
import { inPlainView, onFirstScreen } from './env';
import { onHover } from './hover';
import { MEME, STEPS_PIN_MEDIA, STEPS_PIN_LENGTH } from '@/constants';

export type ZineOptions = {
  phrases?: string[];
  copied?: string;
  copyOk?: string;
  copyFail?: string;
  navigate?: (href: string) => void;
  late?: boolean;
};

const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode) => [...r.querySelectorAll<T>(s)];

function makeDrag(D: typeof Draggable, el: HTMLElement, bounds: HTMLElement) {
  const reduce = prefersReduced();
  return D.create(el, {
    bounds, inertia: !reduce, edgeResistance: 0.65, zIndexBoost: true,
    onPress(this: Draggable) { if (!reduce) gsap.to(this.target, { scale: 1.08, duration: 0.2, ease: 'power2.out', overwrite: 'auto' }); },
    onRelease(this: Draggable) { if (!reduce) gsap.to(this.target, { scale: 1, duration: 0.5, ease: 'elastic.out(1,.5)' }); },
  })[0];
}

export function flyIn(el: Element | null, delay = 0) {
  if (!el) return gsap.timeline();
  return gsap.fromTo(el.querySelectorAll('.c'),
    { x: () => gsap.utils.random(-220, 220), y: () => gsap.utils.random(-180, 140), rotation: () => gsap.utils.random(-110, 110), scale: 1.6, opacity: 0 },
    { x: 0, y: 0, rotation: (_i: number, tg: HTMLElement) => +(tg.dataset.r || 0), scale: 1, opacity: 1, duration: 0.9, ease: 'back.out(1.6)', stagger: { each: 0.03, from: 'random' }, delay });
}

const BOOK_PIN_MEDIA = '(min-width: 901px)';

/**
 * The book with the keyboard and a screen reader. Reading order: p1, each sheet's front and back, the end page; spread
 * k shows pages 2k and 2k + 1. Only the open spread and the page just before and just after it can take the focus; the
 * pages under the sheets are inert. Focus on a page that is not open calls `open(k)` with its spread, so the focus ring
 * is never under a sheet. `shown(k)` tells it which spread is open now.
 */
function bookKeys(book: HTMLElement, open: (k: number) => void) {
  const pages = [book.querySelector<HTMLElement>(':scope > .pg'), ...$$('.sheet', book).flatMap(s => [s.querySelector<HTMLElement>('.front'), s.querySelector<HTMLElement>('.back')]), book.querySelector<HTMLElement>(':scope > .end')]
    .filter((p): p is HTMLElement => !!p);
  let cur = -1;
  const shown = (k: number) => { if (k === cur) return; cur = k; pages.forEach((p, j) => { p.inert = j < 2 * k - 1 || j > 2 * k + 2; }); };
  const onFocus = (e: FocusEvent) => { const j = pages.findIndex(p => p.contains(e.target as Node)); if (j >= 0) open(j >> 1); };
  book.addEventListener('focusin', onFocus);
  return { shown, off: () => { book.removeEventListener('focusin', onFocus); pages.forEach(p => { p.inert = false; }); } };
}

/** Narrow screens: the pages of the book stick one over another (globals.css), the covered one steps back a little. */
function stackSheets(book: HTMLElement): () => void {
  const sheets = $$('.pg', book).filter(p => !p.classList.contains('end2'));
  sheets.forEach((p, i) => p.style.setProperty('--i', String(Math.min(i, 3))));
  // a sheet taller than the room under the header could never be read to its end while stuck: then no stack
  const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
  const fit = () => book.classList.toggle('stacked', sheets.every(p => p.offsetHeight <= innerHeight - header - 16));
  fit();
  ScrollTrigger.addEventListener('refreshInit', fit);
  sheets.slice(0, -1).forEach((p, i) => gsap.to(p, {
    scale: 0.94, rotation: i % 2 ? 1.2 : -1.2, transformOrigin: '50% 0', ease: 'none',
    scrollTrigger: { trigger: sheets[i + 1], start: 'top bottom', end: 'top 20%', scrub: true },
  }));
  ScrollTrigger.refresh();
  return () => {
    ScrollTrigger.removeEventListener('refreshInit', fit);
    book.classList.remove('stacked');
    sheets.forEach(p => p.style.removeProperty('--i'));
  };
}

export function initZine(root: HTMLElement, opts: ZineOptions = {}): () => void {
  const reduce = prefersReduced(), fine = finePointer();
  const off: (() => void)[] = [];
  let dead = false;
  off.push(() => { dead = true; });
  const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Document, ev: K, fn: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(ev, fn as EventListener); off.push(() => el.removeEventListener(ev, fn as EventListener));
  };

  $$<HTMLButtonElement>('[data-copy]', root).forEach(b => {
    b.id ||= 'cp-' + b.dataset.copy;
    b.setAttribute('aria-labelledby', `${b.id} ${b.dataset.copy}`);
  });
  $$<HTMLButtonElement>('[data-copy]', root).forEach(b => on(b, 'click', () => {
    const src = document.getElementById(b.dataset.copy || ''); if (!src) return;
    const txt = src.textContent || '', label = b.textContent;
    const ok = () => { b.textContent = opts.copied || '✓'; setTimeout(() => { b.textContent = label; }, 1600); if (opts.copyOk) toast({ img: MEME.copied, text: opts.copyOk }); };
    const sel = () => {
      const rg = document.createRange(); rg.selectNodeContents(src); getSelection()?.removeAllRanges(); getSelection()?.addRange(rg);
      if (opts.copyFail) toast({ text: opts.copyFail, ms: 3500 });
    };
    try { navigator.clipboard.writeText(txt).then(ok, sel); } catch { sel(); }
  }));

  $$('.gv', root).forEach(a => on(a, 'pointerenter', (e: PointerEvent) => {
    const r = a.getBoundingClientRect(); a.style.setProperty('--cx', (e.clientX - r.left) + 'px'); a.style.setProperty('--cy', (e.clientY - r.top) + 'px');
  }));

  const routes = $$('.steps', root).map(steps => {
    const svg = steps.querySelector('svg')!, path = steps.querySelector('path')!;
    const build = () => {
      const br = steps.getBoundingClientRect();
      const pts = $$('.stp .n', steps).map(n => { const r = n.getBoundingClientRect(); return [r.left - br.left + r.width / 2, r.top - br.top + r.height / 2, n.offsetWidth / 2]; });
      if (!pts.length) return;
      svg.setAttribute('viewBox', `0 0 ${br.width} ${br.height}`);
      let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        const [x0, y0, r0] = pts[i - 1], [x1, y1] = pts[i];
        if (Math.abs(x1 - x0) > Math.abs(y1 - y0)) { const h = Math.min(r0 * 1.9, 120); d += ` C${(x0 + (x1 - x0) * 0.32).toFixed(1)},${(y0 - h).toFixed(1)} ${(x0 + (x1 - x0) * 0.68).toFixed(1)},${(y1 - h).toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`; }
        else d += ` L${x1.toFixed(1)},${y1.toFixed(1)}`;
      }
      path.setAttribute('d', d);
    };
    build(); return { steps, path, build };
  });
  // the route follows the layout on every refresh (resize, a turned phone, fonts), with reduced motion too:
  routes.forEach(({ build }) => {
    ScrollTrigger.addEventListener('refreshInit', build);
    off.push(() => ScrollTrigger.removeEventListener('refreshInit', build));
  });

  const book = root.querySelector<HTMLElement>('#book');
  if (book && opts.navigate) on(book, 'click', (e: MouseEvent) => {
    const tg = e.target as HTMLElement, pg = tg.closest<HTMLElement>('[data-href]');
    if (pg && !tg.closest('a')) opts.navigate!(pg.dataset.href!);
  });

  const ctx = gsap.context(() => {
    const stickers = $$('[data-drag-area]', root).flatMap(area => $$('.stk', area).map(s => [s, area] as const));
    stickers.forEach(([s]) => gsap.set(s, { rotation: +(s.dataset.rot || 0) }));
    if (stickers.length || root.querySelector('[data-slap]')) loadDraggable().then(D => {
      if (!dead) ctx.add(() => stickers.forEach(([s, area]) => makeDrag(D, s, area)));
    }, () => {});

    if (reduce && book) gsap.matchMedia().add(BOOK_PIN_MEDIA, () => {
      const sheets = $$('.sheet', book);
      const open = (k: number) => {
        sheets.forEach((s, i) => gsap.set(s, { rotationY: i < k ? -180 : 0, zIndex: i < k ? 40 + i : 30 - i }));
        keys.shown(k);
      };
      const keys = bookKeys(book, open);
      open(0);
      return () => { keys.off(); sheets.forEach(s => gsap.set(s, { clearProps: 'transform,zIndex' })); };
    });

    if (reduce) { $$('.stp', root).forEach(s => s.classList.add('on')); return; }

    if (fine) $$('[data-cut]', root).forEach(el => {
      let busy = false;
      off.push(onHover(el, () => {
        if (busy) return; busy = true;
        gsap.timeline({ onComplete: () => { busy = false; } })
          .to(el.querySelectorAll('.c'), { x: () => gsap.utils.random(-18, 18), y: () => gsap.utils.random(-22, 8), rotation: () => gsap.utils.random(-24, 24), duration: 0.26, ease: 'power2.out', stagger: { each: 0.01, from: 'random' } })
          .to(el.querySelectorAll('.c'), { x: 0, y: 0, rotation: (_i: number, tg: HTMLElement) => +(tg.dataset.r || 0), duration: 0.8, ease: 'elastic.out(1, .45)', stagger: { each: 0.01, from: 'random' } });
      }));
    });

    const seen = (el: Element) => !!opts.late && inPlainView(el);
    $$('.sh h2, .contact h2, .pagehead h1', root).filter(h => !seen(h)).forEach(h => {
      const c = h.querySelector('[data-cut]'), isHead = h.closest('.pagehead');
      if (c) gsap.set(c.querySelectorAll('.c'), { opacity: 0 });
      const run = () => { gsap.from(h, { y: 40, duration: 0.8 }); if (c) flyIn(c, 0.1); };
      if (isHead) gsap.delayedCall(0.25, run); else ScrollTrigger.create({ trigger: h, start: 'top 85%', once: true, onEnter: run });
    });
    $$('.sh .no, .pagehead .no', root).filter(n => !seen(n)).forEach(n => gsap.from(n, { scale: 1.8, rotation: -20, opacity: 0, duration: 0.6, ease: 'power4.in', scrollTrigger: { trigger: n, start: 'top 90%' } }));
    // first-screen text is never hidden: it only moves in (an invisible element cannot be the page's largest paint)
    $$('.pagehead .lead', root).filter(l => !seen(l)).forEach(l => gsap.from(l, { y: 30, duration: 0.9, delay: 0.5 }));

    // a meme already on the first screen does not fade (it may be the page's largest paint)
    // memes slapped in like stickers (not the error cat, not the ones inside a dialog: those animate when shown)
    $$('.meme', root).filter(m => !m.classList.contains('errmeme') && !m.closest('dialog, .done') && !seen(m)).forEach(m =>
      gsap.from(m, { scale: 1.9, rotation: () => gsap.utils.random(-40, 40), opacity: onFirstScreen(m) ? 1 : 0, duration: 0.4, ease: 'power4.in', scrollTrigger: { trigger: m, start: 'top 88%', once: true } }));

    const SL = [['var(--lime)', 'var(--on-accent)'], ['var(--orange)', 'var(--on-accent)'], ['var(--scrap-dark)', 'var(--scrap-dark-ink)'], ['var(--scrap-light)', 'var(--on-accent)']];
    let slapN = 0;
    $$('[data-slap]', root).forEach(area => on(area, 'click', (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('a,button,input,textarea,label,.stk,.slap,.taped,.cut,p,h1,h2,h3,.meta,.ringbtn,.hint,.meme')) return;
      if (area.querySelectorAll('.slap').length > 12) area.querySelector('.slap')?.remove();
      const s = document.createElement('div'); s.className = 'slap'; s.setAttribute('aria-hidden', 'true');
      const [bg, fg] = SL[slapN % SL.length], ph = opts.phrases || ['★'];
      s.style.background = bg; s.style.color = fg; s.textContent = ph[slapN++ % ph.length];
      area.appendChild(s);
      const r = area.getBoundingClientRect();
      gsap.set(s, { left: e.clientX - r.left, top: e.clientY - r.top, xPercent: -50, yPercent: -50 });
      gsap.fromTo(s, { scale: 2.4, rotation: gsap.utils.random(-50, 50), opacity: 0 }, { scale: 1, rotation: gsap.utils.random(-12, 12), opacity: 1, duration: 0.35, ease: 'power4.in' });
      loadDraggable().then(D => { if (!dead) makeDrag(D, s, area); }, () => {});
    }));

    $$('.trail', root).forEach(trail => {
      const area = trail.parentElement!, pics = (trail.dataset.src || '').split(',').filter(Boolean);
      if (!pics.length) return;
      let px = -999, py = -999, pi = 0;
      const drop = (x: number, y: number) => {
        const im = document.createElement('img'); im.src = pics[pi++ % pics.length]; im.alt = ''; trail.appendChild(im);
        const r = trail.getBoundingClientRect();
        gsap.set(im, { left: x - r.left - 44, top: y - r.top - 55, rotation: gsap.utils.random(-16, 16), scale: 0.55 });
        gsap.timeline({ onComplete: () => im.remove() })
          .to(im, { scale: 1, duration: 0.35, ease: 'back.out(2)' })
          .to(im, { y: '+=' + gsap.utils.random(140, 260), rotation: '+=' + gsap.utils.random(-40, 40), opacity: 0, duration: 0.9, ease: 'power2.in' }, '+=.3');
      };
      if (fine) on(area, 'pointermove', (e: PointerEvent) => {
        if ((e.target as HTMLElement).closest('p, .hint, a, button')) return;
        if (Math.hypot(e.clientX - px, e.clientY - py) < 70) return;
        px = e.clientX; py = e.clientY; drop(px, py);
      });
      else {
        let acc = 0, last = 0;
        ScrollTrigger.create({ trigger: area, start: 'top top', end: 'bottom top', onUpdate: self => {
          const y = self.scroll(); acc += Math.abs(y - last); last = y;
          if (acc > 80) { acc = 0; const r = trail.getBoundingClientRect(); drop(r.left + gsap.utils.random(60, r.width - 60), r.top + gsap.utils.random(80, Math.min(r.height, innerHeight) - 100)); }
        } });
      }
    });

    if (book) {
      const mm = gsap.matchMedia();
      mm.add(BOOK_PIN_MEDIA, () => {
        const sheets = $$('.sheet', book), dots = $$('#prog i', root);
        sheets.forEach((s, i) => gsap.set(s, { zIndex: 30 - i, rotationY: 0 }));
        const tl = gsap.timeline({ scrollTrigger: { trigger: root.querySelector('#stage'), start: 'top top', end: '+=' + sheets.length * 95 + '%', pin: true, scrub: 0.6,
          onUpdate: self => { const k = Math.min(dots.length - 1, Math.floor(self.progress * sheets.length + 0.02)); dots.forEach((d, j) => d.classList.toggle('on', j <= k)); } } });
        tl.from(book, { y: 60, rotationX: 10, duration: 0.4, ease: 'power2.out' });
        const turns: [number, number][] = [];
        sheets.forEach((s, i) => {
          const sh = s.querySelector('.shade');
          tl.to(s, { rotationY: -180, duration: 1, ease: 'power1.inOut' }, '+=.35');
          turns.push([tl.duration() - 1, tl.duration()]);
          if (sh) tl.to(sh, { opacity: 1, duration: 0.5, ease: 'power1.in' }, '<').to(sh, { opacity: 0, duration: 0.5, ease: 'power1.out' }, '<.5');
          tl.set(s, { zIndex: 40 + i }, '<');
        });
        tl.to({}, { duration: 0.35 });
        // keyboard: spread k lies open between the end of turn k - 1 and the start of turn k. A focused page outside the
        // the browser's own scroll to the focus (next frame), which may have moved the pin
        const D = tl.duration(), st = tl.scrollTrigger!;
        const lo = (k: number) => (k ? turns[k - 1][1] : 0), hi = (k: number) => (k < turns.length ? turns[k][0] : D);
        const keys = bookKeys(book, k => requestAnimationFrame(() => {
          if (dead) return;
          const t = gsap.utils.clamp(0, 1, (scrollY - st.start) / (st.end - st.start)) * D;
          if (scrollY >= st.start && scrollY <= st.end && t >= lo(k) && t <= hi(k)) return;
          const y = Math.round(st.start + (st.end - st.start) * (Math.max(lo(k), 0.4) + hi(k)) / 2 / D);
          // natively too: Lenis follows a native scroll, its own immediate scrollTo can be a no-op right after the browser's
          getLenis()?.scrollTo(y, { immediate: true, force: true });
          if (Math.abs(scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' });
          ScrollTrigger.update(); st.getTween()?.progress(1);
        }));
        const opened = () => { const t = tl.time(); keys.shown(turns.filter(([a, b]) => t >= (a + b) / 2).length); };
        tl.eventCallback('onUpdate', opened); opened();
        return () => { keys.off(); sheets.forEach(s => gsap.set(s, { clearProps: 'transform,zIndex' })); };
      });
      mm.add('(max-width: 900px)', () => {
        return stackSheets(book);
      });
    }

    $$('.exp .row', root).forEach((r, i) => {
      gsap.from(r, { xPercent: i % 2 ? 30 : -30, opacity: 0, duration: 0.9, ease: 'power4.out', scrollTrigger: { trigger: r, start: 'top 90%' } });
      const s = r.querySelector('.seal i'); if (s) gsap.from(s, { scale: 2.6, rotation: 40, opacity: 0, duration: 0.35, ease: 'power4.in', delay: 0.45, scrollTrigger: { trigger: r, start: 'top 90%' } });
    });

    routes.forEach(({ steps, path }) => {
      const sts = $$('.stp', steps), n = Math.max(1, sts.length - 1);
      const light = (s: ScrollTrigger) => sts.forEach((st, i) => st.classList.toggle('on', s.progress >= i / n - 0.001));
      const section = (steps.closest('section') as HTMLElement | null) ?? steps;
      const show = () => path.style.removeProperty('visibility');
      path.style.visibility = 'hidden';
      off.push(show);
      loadDrawSVG().then(() => {
        if (dead) return;
        ctx.add(() => {
          const pin = matchMedia(STEPS_PIN_MEDIA).matches;
          const tw = gsap.fromTo(path, { drawSVG: '0%' }, { drawSVG: '100%', ease: 'none', scrollTrigger: pin
            ? { trigger: section, start: () => (section.offsetHeight > innerHeight ? 'top top' : 'center center'), end: () => '+=' + Math.round(innerHeight * STEPS_PIN_LENGTH), pin: true, scrub: 0.6, invalidateOnRefresh: true, onUpdate: light }
            : { trigger: steps, start: 'top 70%', end: 'bottom 55%', scrub: true, onUpdate: light } });
          const re = () => { tw.invalidate(); };
          ScrollTrigger.addEventListener('refreshInit', re);
          off.push(() => ScrollTrigger.removeEventListener('refreshInit', re));
          // created after the others (DrawSVG came in late): put it in page order and let everything below see its pin
          if (pin) { ScrollTrigger.sort(); ScrollTrigger.refresh(); }
        });
        show();
      }, show);
      sts.forEach((st, i) => gsap.from(st.querySelector('.n'), { scale: 0, rotation: -90, duration: 0.9, ease: 'back.out(2)', delay: i * 0.1, scrollTrigger: { trigger: steps, start: 'top 85%', once: true } }));
    });

    $$('.give', root).forEach(give => {
      const gvs = $$('.gv', give); gsap.set(gvs, { transformOrigin: '50% 0' });
      // the trigger line is inside the screen: cells still below it start hidden, or they would show, vanish and paste in again
      if (give.getBoundingClientRect().top > innerHeight * 0.78) gsap.set(gvs, { opacity: 0 });
      ScrollTrigger.create({ trigger: give, start: 'top 78%', once: true, onEnter: () => {
        gsap.set(gvs, { opacity: 1 }); // the from() below takes them back to 0 in the same frame
        gsap.timeline().from(gvs, { y: -70, rotation: () => gsap.utils.random(-7, 7), scale: 1.08, opacity: 0, duration: 0.55, ease: 'power4.in', stagger: 0.09 })
          .to(gvs, { keyframes: { y: [0, 4, -1, 0] }, duration: 0.3, ease: 'none', stagger: 0.09 }, '<.5')
          .from(gvs.map(g => g.querySelector('.big')).filter(Boolean), { scale: 2.2, rotation: -16, opacity: 0, transformOrigin: '0% 100%', duration: 0.32, ease: 'power4.in', stagger: 0.09 }, '-=.35');
      } });
    });

    $$('.rack', root).forEach(rack => {
      const tags = $$('.ptag', rack), base = tags.map((_, i) => [-3, 2, -1.5, 3, -2.5][i % 5]);
      tags.forEach((tg, i) => gsap.set(tg, { rotation: base[i] }));
      gsap.from(tags, { y: -220, rotation: () => gsap.utils.random(-30, 30), duration: 1.2, ease: 'elastic.out(1,.5)', stagger: 0.08, scrollTrigger: { trigger: rack, start: 'top 75%' } });
      tags.forEach((tg, i) => off.push(onHover(tg,
        () => gsap.to(tg, { rotation: 0, scale: 1.03, duration: 0.4, ease: 'back.out(3)', overwrite: 'auto' }),
        () => gsap.to(tg, { rotation: base[i], scale: 1, duration: 1.2, ease: 'elastic.out(1.2,.35)', overwrite: 'auto' }))));
      ScrollTrigger.create({ trigger: rack, start: 'top bottom', end: 'bottom top', onUpdate: s => {
        const v = gsap.utils.clamp(-12, 12, s.getVelocity() / 120);
        if (Math.abs(v) > 2) tags.forEach((tg, i) => gsap.to(tg, { rotation: base[i] + v * (i % 2 ? 1 : -1), duration: 0.2, overwrite: 'auto', onComplete: () => { gsap.to(tg, { rotation: base[i], duration: 1.1, ease: 'elastic.out(1,.3)' }); } }));
      } });
    });

    $$('.pcard', root).forEach((c, i) => gsap.from(c, { y: 90, rotation: gsap.utils.random(-5, 5), opacity: 0, duration: 0.9, ease: 'back.out(1.3)', delay: (i % 3) * 0.06, scrollTrigger: { trigger: c, start: 'top 92%', once: true } }));
    $$('.chan', root).forEach(ch => gsap.from($$('div', ch), { xPercent: -30, opacity: 0, stagger: 0.08, duration: 0.8, scrollTrigger: { trigger: ch, start: 'top 88%' } }));
  }, root);

  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh);

  return () => { off.forEach(f => f()); ctx.revert(); };
}
