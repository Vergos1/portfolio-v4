import { gsap } from '@/lib/gsap';
import { LAB_LAYOUT_SHIFT as C } from '@/constants';
import type { LabDemoModule } from '@/types';
import { zoneRuler } from '../lab-speed-demos.ruler';
import { firstFamily, fontFaces, pageDoc, wavesFor, type Faces } from './layout-shift.frame';
import { HAS_LAYOUT_SHIFT as LI, blocks, estimate, type ShiftEntry } from './layout-shift.measure';
import { clamp, layoutShiftMarks, rectVars, type FrameRect } from './layout-shift.marks';

type Result = 'hit' | 'sub' | 'miss' | 'none';
type Run = {
  n: number; mode: string; timers: number[]; entries: ShiftEntry[]; forgiven: ShiftEntry[]; score: number; est: number;
  tapT: number | null; result: Result | null; final: boolean; closed: boolean;
  lensEl: Element | null; lensRect: FrameRect | null; first?: FrameRect; last?: FrameRect;
  po?: PerformanceObserver | null; fd?: Document; fw?: Window & typeof globalThis; t0?: number; add?: HTMLElement;
};

const rectOf = (el: Element): FrameRect => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };

export const layoutShift: LabDemoModule = {
  mount(ctx) {
    const { root, reduced } = ctx;
    const q = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
    const stage = q('.stage'), snapshot = stage.innerHTML;
    const btn = q('#d8b'), btnLabels = [...btn.children];
    const modeBtns = [...root.querySelectorAll<HTMLElement>('.sbar button')];
    const phone = q('.phone'), vp = q('.vp'), screen = q('.screen'), idle = q('.idle'), tapl = q<HTMLButtonElement>('.tapl'), marks = q('.marks');
    const score = q('.score'), num = q('.num'), numV = q('.num .v'), numVd = q('.num .vd'), cap = q('.cap8'), notesEl = q('.notes'), zr = q('.zr');
    const nf2 = new Intl.NumberFormat(ctx.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const nfS = new Intl.NumberFormat(ctx.locale, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
    const ruler = zoneRuler(zr, { max: C.RULER_MAX, keep: C.KEEP, fmt: v => nf2.format(v) });
    const rulerLabel = zr.getAttribute('aria-label') || '';
    const lang = (ctx.locale || 'uk').slice(0, 2);
    const fam = { d: firstFamily('--display') || 'Fixel Display', t: firstFamily('--text') || 'Fixel Text', m: firstFamily('--mono') || 'JetBrains Mono' };
    const photoUrl = new URL(C.PHOTO, document.baseURI).href;
    const ac = new AbortController();
    const on = <E extends Event>(el: EventTarget, ev: string, fn: (e: E) => void) => el.addEventListener(ev, fn as EventListener, { signal: ac.signal });
    const gx = gsap.context(() => {}, root);
    const moving = !reduced;
    const anim = (fn: () => void) => { if (moving) gx.add(fn); };
    if (!LI) cap.textContent = ctx.t('d8capEst');

    let mode = 'usual', state = 'idle', k = 1, ro: ResizeObserver | null = null, photo: HTMLImageElement | null = null, faces: Faces | null = null;
    let runN = 0, tok = 0, R: Run | null = null;
    const results: { n: number; v: number }[] = [];
    let lens: HTMLElement | null = null, lensOn = false;
    const mk = layoutShiftMarks({ marks, phone, t: ctx.t, k: () => k, moving, anim });

    const zone = (v: number) => { const r = Math.round(v * 100) / 100; return r <= C.GOOD ? 'good' : r <= C.POOR ? 'mid' : 'poor'; };
    const verdict = (z: string) => ctx.t(z === 'good' ? 'vGood' : z === 'mid' ? 'vMid' : 'vPoor');
    const showScore = (v: number | null) => {
      if (v == null) { numV.textContent = '—'; numVd.textContent = ''; delete num.dataset.zone; return; }
      const z = zone(v); numV.textContent = nf2.format(v); numVd.textContent = verdict(z); num.dataset.zone = z;
      score.dataset.cls = String(+v.toFixed(3));
    };
    const setState = (s: string) => {
      state = s; root.dataset.runState = s;
      const busy = s === 'running';
      [btn, ...modeBtns].forEach(b => { if (busy) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled'); });
    };

    // phone scale: the frame is always 360×640 CSS px, scaled to the phone's screen
    const fit = () => { k = vp.clientWidth / C.VW || 1; phone.style.setProperty('--k', k.toFixed(4)); };

    const WHOLE = { x: 6, y: 6, w: C.VW - 12, h: C.VH - 12 };
    const placeLens = () => {
      if (!lensOn) { if (lens) lens.hidden = true; return; }
      if (!lens) { lens = document.createElement('i'); lens.className = 'lens'; marks.appendChild(lens); }
      lens.hidden = false;
      rectVars(lens, state === 'running' && R && R.lensRect ? R.lensRect : WHOLE);
    };
    const tappables = () => {
      const fd = R && R.fd; if (!fd) return [];
      return ['#cart', '#ship.on', '#sub', '#add'].map(s => fd.querySelector(s)).filter((el): el is Element => !!el)
        .map(el => ({ el, r: rectOf(el) })).filter(o => o.r.h > 0 && o.r.y < C.VH).sort((a, b) => a.r.y - b.r.y);
    };
    const moveLens = (dir: number) => {
      const list = tappables(); if (!list.length || !R) return;
      let i = list.findIndex(o => o.el === R!.lensEl);
      if (i < 0) i = list.reduce((best, o, j) => Math.abs(o.r.y - R!.lensRect!.y) < Math.abs(list[best].r.y - R!.lensRect!.y) ? j : best, 0);
      else i = clamp(i + dir, 0, list.length - 1);
      R.lensEl = list[i].el; R.lensRect = list[i].r; placeLens();
    };

    const stopTimers = () => { if (!R) return; R.timers.forEach(clearTimeout); R.timers = []; if (R.po) { R.po.disconnect(); R.po = null; } };
    const recount = () => {
      if (!R) return;
      let sum = 0; const forgiven: ShiftEntry[] = [];
      for (const e of R.entries) {
        if (R.tapT != null && e.startTime >= R.tapT && e.startTime <= R.tapT + C.INPUT_WINDOW) forgiven.push(e); else sum += e.value;
      }
      R.score = sum; R.forgiven = forgiven; showScore(sum);
    };
    const addEntry = (e: ShiftEntry) => { if (!R || state !== 'running' || R.t0 == null || e.startTime < R.t0) return; R.entries.push({ value: e.value, startTime: e.startTime }); recount(); };

    const start = (keyboard: boolean) => {
      if (state === 'running') return;
      const my = ++tok;
      setState('running');
      R = { n: runN + 1, mode, timers: [], entries: [], forgiven: [], score: 0, est: 0, tapT: null, result: null, final: false, closed: false, lensEl: null, lensRect: null };
      marks.replaceChildren(); lens = null; notesEl.replaceChildren();
      showScore(null); score.dataset.result = ''; score.dataset.cls = ''; delete score.dataset.est;
      if (keyboard) { tapl.focus(); ctx.announce(ctx.t('d8opening')); }
      if (!ro) { ro = new ResizeObserver(fit); ro.observe(vp); fit(); }
      lensOn = tapl.matches(':focus-visible'); placeLens();
      if (!photo) { photo = new Image(); photo.src = photoUrl; photo.decode().catch(() => {}); }
      if (!faces) faces = fontFaces([fam.d, fam.t, fam.m]);
      boot(my).catch(() => { if (my === tok) { tok++; stopTimers(); setState('aborted'); } });
    };

    const boot = async (my: number) => {
      if (!R) return;
      const fr = document.createElement('iframe');
      fr.setAttribute('tabindex', '-1'); fr.setAttribute('aria-hidden', 'true');
      fr.inert = true; // nothing inside can take focus. Inert on the frame element, not on its body: an inert body would hide every element from elementFromPoint
      fr.srcdoc = pageDoc({ reserve: R.mode === 'reserve', t: ctx.t, raw: ctx.raw, lang, fam, faces: faces! });
      idle.hidden = true;
      screen.replaceChildren(fr);
      await new Promise(ok => fr.addEventListener('load', ok, { once: true }));
      if (my !== tok || !R) return;
      const fd = fr.contentDocument!, fw = fr.contentWindow as Window & typeof globalThis;
      const need = [`900 22px "${fam.d}"`, `400 15px "${fam.t}"`, `500 15px "${fam.t}"`];
      if (R.mode === 'reserve') need.push(`700 11px "${fam.m}"`);
      // start the clock only once fonts are ready, or the font swap adds a shift that isn't part of the plan
      await Promise.all(need.map(f => fd.fonts.load(f).catch(() => {})));
      await fd.fonts.ready;
      await new Promise(ok => fw.requestAnimationFrame(() => fw.requestAnimationFrame(ok)));
      if (my !== tok || !R) return;
      const run = R;
      run.fd = fd; run.fw = fw; run.t0 = fw.performance.now();
      run.add = fd.getElementById('add')!; run.first = rectOf(run.add); run.last = run.first;
      run.lensEl = run.add; run.lensRect = run.first; placeLens();
      showScore(0);
      if (LI) {
        run.po = new fw.PerformanceObserver(list => list.getEntries().forEach(e => addEntry(e as unknown as ShiftEntry)));
        run.po.observe({ type: 'layout-shift', buffered: true });
      }
      const W = wavesFor(fd, ctx.t, run.mode === 'reserve', photoUrl);
      C.WAVES.forEach((ms, i) => run.timers.push(window.setTimeout(async () => {
        const w = W[i], prep = w.prep ? await w.prep() : null;
        if (my !== tok || state !== 'running') return;
        const before = blocks(fd), at = fw.performance.now();
        w.apply(prep);
        const after = blocks(fd), est = estimate(before, after);
        run.last = rectOf(run.add!);
        run.est += est; score.dataset.est = run.est.toFixed(3);
        if (!LI) addEntry({ value: est, startTime: at });
      }, ms)));
      run.timers.push(window.setTimeout(() => { run.final = true; if (run.tapT != null) close(); }, C.FINAL));
      run.timers.push(window.setTimeout(close, C.TAP_UNTIL));
    };

    const close = () => {
      if (!R || state !== 'running' || R.closed) return;
      const run = R;
      run.closed = true;
      if (run.po) { try { run.po.takeRecords().forEach(e => addEntry(e as unknown as ShiftEntry)); } catch { } }
      stopTimers();
      runN = run.n;
      const result: Result = run.result || 'none';
      score.dataset.result = result;
      run.last = rectOf(run.add!);
      mk.overlay(run.first!, run.last);
      const resText = ctx.t({ hit: 'd8resHit', sub: 'd8resSub', miss: 'd8resMiss', none: 'd8resNone' }[result]);
      const note = (text: string) => { const p = document.createElement('p'); p.textContent = text; notesEl.appendChild(p); };
      notesEl.replaceChildren(); note(resText);
      run.forgiven.forEach(e => note(ctx.t('d8forgiven', { s: nfS.format(Math.max(0, e.startTime - run.tapT!) / 1000) })));
      const prev = results[results.length - 1];
      if (prev) ruler.pen(String(prev.n), prev.v);
      ruler.tag(run.score);
      results.push({ n: run.n, v: run.score });
      const list = results.map(r => `${r.n}) ${nf2.format(r.v)}`).join('; ');
      zr.setAttribute('aria-label', rulerLabel + ' ' + ctx.t('d8rulerRuns', { list }));
      ctx.announce(ctx.t('d8live', { n: run.n, cls: nf2.format(run.score), verdict: verdict(zone(run.score)), result: resText }) + (run.forgiven.length ? ' ' + ctx.t('d8liveForgiven') : ''));
      btnLabels[0].setAttribute('aria-hidden', 'true'); btnLabels[1].removeAttribute('aria-hidden');
      setState('done'); placeLens();
    };

    const abort = () => {
      if (state !== 'running') return;
      tok++; stopTimers();
      notesEl.replaceChildren();
      const p = document.createElement('p'); p.textContent = ctx.t('d8abort'); notesEl.appendChild(p);
      ctx.announce(ctx.t('d8abort'));
      setState('aborted'); placeLens();
    };

    const tapAt = (x: number, y: number, timeStamp: number) => {
      if (!R || state !== 'running' || R.t0 == null || R.tapT != null || !R.fw || !R.fd) return;
      const tapT = timeStamp + performance.timeOrigin - R.fw.performance.timeOrigin;
      if (tapT > R.t0 + C.TAP_UNTIL) return;
      R.tapT = tapT;
      const el = R.fd.elementFromPoint(clamp(x, 0, C.VW - 1), clamp(y, 0, C.VH - 1));
      R.result = el && el.closest('#add') ? 'hit' : el && el.closest('#sub') ? 'sub' : 'miss';
      recount();
      if (R.result === 'hit') { mk.hit(x, y); const cn = R.fd.getElementById('cn'); if (cn) cn.textContent = '1'; }
      else if (R.result === 'sub') mk.sub(x, y);
      else mk.miss(x, y);
      if (R.final) close();
    };

    on<MouseEvent>(btn, 'click', e => { if (state !== 'running') start(e.detail === 0); });
    modeBtns.forEach(b => on(b, 'click', () => {
      if (state === 'running') return;
      mode = b.dataset.mode!;
      modeBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    }));
    on<MouseEvent>(tapl, 'click', e => {
      if (e.detail === 0) return;
      if (state !== 'running') { start(false); return; }
      const r = vp.getBoundingClientRect();
      tapAt((e.clientX - r.left) / k, (e.clientY - r.top) / k, e.timeStamp);
    });
    on<KeyboardEvent>(tapl, 'keydown', e => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (state !== 'running') { start(true); return; }
        if (R && R.lensRect && R.t0 != null) tapAt(R.lensRect.x + R.lensRect.w / 2, R.lensRect.y + R.lensRect.h / 2, e.timeStamp);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (state === 'running' && R && R.t0 != null) moveLens(e.key === 'ArrowUp' ? -1 : 1);
      }
    });
    on(tapl, 'focus', () => { lensOn = tapl.matches(':focus-visible'); placeLens(); });
    on(tapl, 'blur', () => { lensOn = false; placeLens(); });

    return {
      pause() { abort(); },
      resume() {},
      destroy() {
        abort(); ac.abort();
        if (ro) ro.disconnect();
        gx.revert();
        stage.innerHTML = snapshot;
        btnLabels[0].removeAttribute('aria-hidden'); btnLabels[1].setAttribute('aria-hidden', 'true');
        btn.removeAttribute('aria-disabled');
        root.dataset.runState = 'idle';
        R = null;
      },
    };
  },
};
