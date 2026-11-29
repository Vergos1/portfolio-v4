import { gsap } from '@/lib/gsap';
import { LAB_INPUT_DELAY as C, ZINE_EASE_NAME } from '@/constants';
import type { LabDemoModule } from '@/types';
import { zoneRuler } from '../lab-speed-demos.ruler';
import { HAS_EVENT_TIMING as ET, afterPaint, spin, split, yieldToMain, type Split, type TimingEntry } from './input-delay.measure';

type Press = {
  start: number; click: number; hStart: number; hEnd?: number; paint?: number; kind: 'order' | 'ignored' | 'cap';
  dup: boolean; done: boolean; m: Split | null; timer: number; under?: boolean; approx?: boolean; lost?: boolean;
  n?: number; li?: HTMLLIElement; label?: string;
};

export const inputDelay: LabDemoModule = {
  mount(ctx) {
    const { root, reduced } = ctx;
    const gx = gsap.context(() => {}, root), moving = !reduced;
    const anim = (fn: () => void) => { if (moving) gx.add(fn); };
    const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const stage = q('.stage'), snapshot = stage.innerHTML;
    const clearBtn = q('#d9b'), modeBtns = [...root.querySelectorAll<HTMLElement>('.sbar button')];
    const ord = q('.ord'), obtn = q('.obtn'), [lbl, lblBusy] = [...obtn.children];
    const rwin = q('.rwin'), rhang = q('.rhang'), strip = q('.strip'), rbody = q('.rbody'), lines = q('.rlines'), tail = q('.rtail');
    const [v0, v1] = [...tail.children], rord = q('.rord'), rwst = q('.rwst'), zr = q('.zr'), rulerLabel = zr.getAttribute('aria-label') || '';
    const msUnit = new Intl.NumberFormat(ctx.locale, { style: 'unit', unit: 'millisecond', unitDisplay: 'short', useGrouping: false });
    const ruler = zoneRuler(zr, { max: C.SCALE, keep: C.KEEP, fmt: v => msUnit.format(v) });
    const ac = new AbortController();
    const on = <E extends Event>(el: EventTarget, ev: string, fn: (e: E) => void) => el.addEventListener(ev, fn as EventListener, { signal: ac.signal });
    if (!ET) q('.rap').hidden = false;

    let mode = 'work', busy = false, work: AbortController | null = null, po: PerformanceObserver | null = null;
    let presses: Press[] = [], printed = 0, lineN = 0, orders = 0, dups = 0, worst = 0, lastPress = -Infinity, pending: number | null = null;
    let burst: { orders: number; capped: boolean } = { orders: 0, capped: false };
    const groups = new Map<number, TimingEntry[]>();

    const verdictKey = (ms: number) => (ms <= C.GOOD ? 'vGood' : ms <= C.POOR ? 'vMid' : 'vPoor');
    const setData = () => { root.dataset.orders = String(orders); root.dataset.dups = String(dups); root.dataset.worst = String(Math.round(worst)); };
    const setBusy = (v: boolean) => {
      busy = v;
      if (v) { obtn.setAttribute('aria-busy', 'true'); obtn.setAttribute('aria-disabled', 'true'); lbl.setAttribute('aria-hidden', 'true'); lblBusy.removeAttribute('aria-hidden'); }
      else { obtn.removeAttribute('aria-busy'); obtn.removeAttribute('aria-disabled'); lblBusy.setAttribute('aria-hidden', 'true'); lbl.removeAttribute('aria-hidden'); }
    };

    const stampOk = () => {
      ord.querySelectorAll('.st9').forEach(s => s.remove());
      const s = document.createElement('b'); s.className = 'st9'; s.setAttribute('aria-hidden', 'true'); s.textContent = ctx.t('d9stampOk');
      ord.appendChild(s);
      if (!moving) { s.style.transform = 'translate(-50%,-50%) rotate(-12deg)'; return; }
      anim(() => gsap.timeline()
        .fromTo(s, { xPercent: -50, yPercent: -50, opacity: 0, scale: 2.6, rotation: -30 }, { opacity: 1, scale: 1, rotation: -12, duration: 0.32, ease: 'power4.in' })
        .to(rhang, { keyframes: { y: [0, 4, -2, 0] }, duration: 0.3, ease: 'none' }));
    };

    const stopWork = () => { if (work) { work.abort(); work = null; } if (busy) setBusy(false); };
    const chunked = async () => {
      const job = work = new AbortController();
      await afterPaint(); // the feedback paints first
      let left = C.WORK;
      while (left > 0) {
        if (job.signal.aborted) return;
        const s = Math.min(C.CHUNK, left); spin(s); left -= s;
        if (left > 0) await yieldToMain(); // the browser can paint and take input between slices
      }
      if (!job.signal.aborted) { work = null; setBusy(false); }
    };

    const onPress = (e: MouseEvent) => {
      const hStart = performance.now(), ts = e.timeStamp;
      const start = pending != null && ts - pending < C.PENDING_MAX ? pending : ts; pending = null;
      if (ts - lastPress > C.BURST) burst = { orders: 0, capped: false };
      lastPress = ts;
      if (burst.capped) return;
      const p: Press = { start, click: ts, hStart, kind: 'order', dup: false, done: false, m: null, timer: 0 };
      const painted = afterPaint();
      if (mode === 'feedback' && busy) p.kind = 'ignored';
      else if (burst.orders >= C.CAP) { burst.capped = true; p.kind = 'cap'; p.done = true; }
      else {
        burst.orders++; orders++;
        if (burst.orders > 1) { p.dup = true; dups++; }
        setData();
        if (mode === 'work') { spin(C.WORK); stampOk(); }
        else { setBusy(true); stampOk(); void chunked(); } // feedback at once, the work after the next paint
      }
      p.hEnd = performance.now();
      presses.push(p);
      if (p.kind === 'cap') { flush(); return; }
      void painted.then(tp => {
        p.paint = tp;
        const approx: Split = { total: tp - p.start, wait: Math.max(0, p.hStart - p.start), hand: p.hEnd! - p.hStart, paint: Math.max(0, tp - p.hEnd!) };
        if (!ET) { p.m = approx; p.done = true; flush(); return; }
        // no entry within 1 s: the API only reports 16 ms and up. Say so only when our own after-paint mark (a few ms late by design)
        // also saw a quick press; a slow press always gets an entry, so wait for it and fall back to the mark only if it never comes.
        const fast = approx.total < C.FAST_MARK;
        p.timer = window.setTimeout(() => {
          if (p.done) return;
          if (po) { try { onEntries(po.takeRecords()); } catch { } }
          if (p.done) return;
          if (fast) p.under = true; else { p.m = approx; p.approx = true; }
          p.done = true; flush();
        }, fast ? C.NO_ENTRY : C.NO_ENTRY * 5);
      });
    };

    const onEntries = (entries: PerformanceEntryList) => {
      const touched = new Set<number>();
      for (const e of entries as unknown as TimingEntry[]) {
        if (!e.interactionId) continue;
        let g = groups.get(e.interactionId);
        if (!g) groups.set(e.interactionId, g = []);
        if (!g.some(x => x.name === e.name && x.startTime === e.startTime)) { g.push(e); touched.add(e.interactionId); }
      }
      let fresh = false;
      for (const id of touched) {
        const g = groups.get(id)!;
        const p = presses.find(p => p.kind !== 'cap' && !p.lost && g.some(e => Math.abs(e.startTime - p.start) < 2 || Math.abs(e.startTime - p.click) < 2));
        if (!p) continue;
        const m = split(g);
        if (p.m && !p.approx && m.total <= p.m.total) continue;
        p.m = m; p.under = false; p.approx = false;
        if (p.done && p.li) { fillLine(p); totals(); }
        else { clearTimeout(p.timer); p.done = true; fresh = true; }
      }
      if (fresh) flush();
      if (groups.size > C.GROUPS_KEPT) [...groups.keys()].slice(0, groups.size - C.GROUPS_KEPT).forEach(k => groups.delete(k));
    };
    const connect = () => {
      if (!ET || po) return;
      po = new PerformanceObserver(list => onEntries(list.getEntries()));
      po.observe({ type: 'event', durationThreshold: C.DURATION_THRESHOLD } as PerformanceObserverInit);
    };
    const disconnect = () => {
      if (!po) return;
      try { onEntries(po.takeRecords()); } catch { }
      po.disconnect(); po = null;
      presses.forEach(p => { if (!p.done) { clearTimeout(p.timer); p.done = true; p.lost = true; } });
      flush();
    };

    const fillLine = (p: Press) => {
      const li = p.li!, n = p.n!, ms = p.under ? 0 : Math.round(p.m!.total), vk = p.under ? 'vGood' : verdictKey(ms);
      const text = p.under ? ctx.t('d9rUnder', { n, verdict: ctx.t(vk) }) : ctx.t('d9rLine', { n, ms, verdict: ctx.t(vk) });
      const cells = text.split(/\s{2,}/);
      const row = li.querySelector('.rr')!;
      row.replaceChildren(...cells.map(c => { const s = document.createElement('span'); s.textContent = c; return s; }));
      p.label = cells[0];
      const bar = li.querySelector('.rbar')!, sr = li.querySelector('.sr')!;
      if (p.under) { bar.replaceChildren(); sr.textContent = ''; return; }
      const pc = (v: number) => Math.max(0, Math.min(100, v / C.SCALE * 100)).toFixed(2) + '%';
      const m = p.m!;
      bar.replaceChildren(...([['w', m.wait], ['h', m.hand], ['p', m.paint]] as const).map(([c, v]) => { const i = document.createElement('i'); i.className = c; i.style.width = pc(v); return i; }));
      sr.textContent = ctx.t('d9rSplit', { a: Math.round(m.wait), b: Math.round(m.hand), c: Math.round(m.paint) });
      worst = Math.max(worst, ms);
    };
    const feed = (li: HTMLElement) => anim(() => gsap.from(li, { y: -8, opacity: 0, duration: 0.25, ease: ZINE_EASE_NAME }));
    const print = (p: Press) => {
      if (p.lost) return '';
      const li = document.createElement('li');
      if (p.kind === 'cap') { li.className = 'rl rcap'; li.textContent = ctx.t('d9rCap'); lines.appendChild(li); feed(li); return ctx.t('d9liveCap'); }
      p.n = ++lineN; p.li = li; li.className = 'rl';
      li.innerHTML = '<div class="rr"></div>' + (p.kind === 'ignored' ? '<div class="rx"></div>' : '') + '<div class="rbar" aria-hidden="true"></div><span class="sr"></span>';
      if (p.kind === 'ignored') li.querySelector('.rx')!.textContent = ctx.t('d9rIgnored');
      fillLine(p);
      lines.appendChild(li);
      if (p.dup) {
        const d = document.createElement('b'); d.className = 'dup9'; d.setAttribute('aria-hidden', 'true'); d.textContent = ctx.t('d9stampDup'); li.appendChild(d);
        if (!moving) d.style.transform = 'rotate(-8deg)';
        else anim(() => gsap.fromTo(d, { opacity: 0, scale: 2.6, rotation: -30 }, { opacity: 1, scale: 1, rotation: -8, duration: 0.25, ease: 'power4.in' }));
      }
      feed(li);
      const ms = p.under ? 0 : Math.round(p.m!.total);
      ruler.pen(p.label!, ms);
      if (p.kind === 'ignored') return ctx.t('d9liveIgnored');
      if (p.under) return [...li.querySelectorAll('.rr span')].map(s => s.textContent).join(', ') + '.';
      return ctx.t('d9live', { ms, verdict: ctx.t(verdictKey(ms)), orders });
    };
    const totals = () => {
      rord.textContent = ctx.t('d9rOrders', { n: orders, dups });
      rwst.textContent = ctx.t('d9rWorst', { ms: Math.round(worst) });
      v0.setAttribute('aria-hidden', 'true'); v1.removeAttribute('aria-hidden');
      setData();
      if (worst > 0) { ruler.tag(worst); zr.setAttribute('aria-label', rulerLabel + ' ' + ctx.t('d9rWorst', { ms: Math.round(worst) })); }
    };
    const layout = () => {
      // keep at most 20 lines: a removed line leaves its height as padding, so the lines below it don't move
      while (lines.querySelectorAll('.rl').length > C.MAX_LINES) {
        const first = lines.querySelector<HTMLElement>('.rl')!, h = first.offsetHeight;
        lines.style.paddingTop = ((parseFloat(lines.style.paddingTop) || 0) + h) + 'px';
        first.remove();
      }
      const olH = lines.offsetHeight, tH = tail.offsetHeight;
      rbody.style.setProperty('--pb', Math.min(olH, tH) + 'px');
      const over = strip.offsetHeight + 18 - rwin.clientHeight, y = over > 0 ? -over : 0;
      if (moving) gx.add(() => { gsap.to(tail, { y: olH, duration: 0.25, ease: ZINE_EASE_NAME, overwrite: 'auto' }); gsap.to(strip, { y, duration: 0.3, ease: ZINE_EASE_NAME, overwrite: 'auto' }); });
      else { (tail as HTMLElement).style.transform = `translateY(${olH}px)`; strip.style.transform = `translateY(${y}px)`; }
    };
    const flush = () => {
      const said: string[] = [];
      while (printed < presses.length && presses[printed].done) { said.push(print(presses[printed])); printed++; }
      if (!said.length) return;
      totals(); layout();
      const text = said.filter(Boolean).join(' ');
      if (text) ctx.announce(text);
    };

    const clear = () => {
      stopWork();
      presses.forEach(p => clearTimeout(p.timer));
      presses = []; printed = 0; lineN = 0; orders = 0; dups = 0; worst = 0; burst = { orders: 0, capped: false }; lastPress = -Infinity; pending = null; groups.clear();
      gx.revert();
      lines.replaceChildren(); lines.style.paddingTop = '';
      ord.querySelectorAll('.st9').forEach(s => s.remove());
      rord.textContent = ctx.t('d9rOrders', { n: 0, dups: 0 }); rwst.textContent = ctx.t('d9rWorst', { ms: 0 });
      v1.setAttribute('aria-hidden', 'true'); v0.removeAttribute('aria-hidden');
      rbody.style.removeProperty('--pb'); (tail as HTMLElement).style.transform = ''; strip.style.transform = ''; rhang.style.transform = '';
      ruler.clear(); zr.setAttribute('aria-label', rulerLabel);
      setData();
    };

    on<PointerEvent>(obtn, 'pointerdown', e => { pending = e.timeStamp; });
    on<KeyboardEvent>(obtn, 'keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) pending = e.timeStamp; });
    on<MouseEvent>(obtn, 'click', onPress);
    on(clearBtn, 'click', () => { clear(); ctx.announce(ctx.t('d9liveClear')); });
    modeBtns.forEach(b => on(b, 'click', () => { mode = b.dataset.mode!; modeBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));

    return {
      pause() { disconnect(); stopWork(); },
      resume() { connect(); },
      destroy() {
        disconnect(); clear(); ac.abort();
        gx.revert();
        stage.innerHTML = snapshot;
        root.dataset.orders = '0'; root.dataset.dups = '0'; root.dataset.worst = '0';
      },
    };
  },
};
