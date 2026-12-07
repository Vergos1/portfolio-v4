'use client';
import type { PressKind, PressNote } from '@/types';
import { PRESS_OFFSET, PRESS_T as T, HEADER_ID } from '@/constants';
import { resetScroll, getLenis } from './lenis';
import { at, cancelAll, ease, isFrozen, now, phone, play, reduced, seekTo, timersInfo } from './press.motion';
import { loadGlyphs, misprintHTML, plateHTML, pressDom, setProof, timeStampHTML } from './press.dom';
import { bootInfo, inkStart, measure } from './press.ready';
import { S, covering, emit, emptyMsg, markBuilt, setState, whenBuilt, type PressConfig, type PressDest, type PressRun } from './press.state';
import { currentKind, destination, dropNote, interceptable, mainKind, pageLang, writeNote } from './press.nav';
import {
  armSkip, commitScroll, dropNow, finishIdle, focusAfter, inkPlates, jump, latePath, lenisStart, lenisStop, navCap,
  printStamp, register, scheduleDrop, slowState, slowStatus, slowSticker, watchdog,
} from './press.moves';

export { onPressReveal, isPressCovering } from './press.state';
const { O, K } = PRESS_OFFSET;

// the glyph chunk is wanted as soon as a sheet is up (stamp, misprint); otherwise it loads at install
if (typeof window !== 'undefined' && bootInfo() && bootInfo()!.mode !== 'idle') loadGlyphs();

function runBoot() {
  const run: PressRun = S.run = { mode: 'boot', kind: 'cover', t0: 0, axis: 'y', msg: emptyMsg() };
  const dm = pressDom(), lang = pageLang();
  emit('boot');
  armSkip();
  at(T.WATCHDOG, watchdog);
  at(T.CAP, () => { if (S.run === run && covering() && !run.dropping && !run.snapped) { run.capped = true; dropNow(phone() ? T.DROP_BOOT_M : T.DROP_BOOT); } });
  inkStart(dm.plO, t0 => {
    run.t0 = t0;
    whenBuilt(A => {
      if (S.run !== run || !covering() || run.dropping) return;
      Promise.all([measure(dm.el, true).catch(() => ({ v: Infinity, ready: A })), loadGlyphs()]).then(([{ v, ready }]) => {
        if (S.run !== run || !covering() || run.dropping) return;
        const R = Math.max(t0 + T.MIN_PRINT, ready, A), stamp = v <= T.STAMP_MAX_V && R <= T.STAMP_MAX_R;
        emit('ready', { v: Math.round(v), R: Math.round(R) });
        if (R > T.CAP - T.SNAP_BOOT) return;
        // the glyph chunk (stamp outlines) can land after the first screen: the register never starts in the past
        const Rs = Math.max(R, now());
        at(Rs, () => {
          if (S.run !== run || !covering() || run.dropping) return;
          run.snapped = true;
          setState('snap');
          if (mainKind() === '404') jump(Rs); else register(Rs, T.SNAP_BOOT);
          emit('snap');
          const printed = stamp && printStamp(timeStampHTML(v, lang, S.cfg?.timeZone || 'Europe/Kyiv'), Rs + T.STAMP_AT);
          if (printed) at(Rs + T.STAMP_AT, () => { if (!run.dropping) { setState('stamp'); emit('stamp', { v: Math.round(v) }); } });
          scheduleDrop(Rs + (printed ? T.DROP_BOOT_STAMP : T.DROP_BOOT_PLAIN), phone() ? T.DROP_BOOT_M : T.DROP_BOOT, 'y');
        });
      });
    });
  });
}

function runArrive(note: PressNote) {
  const tc = note.t0 - performance.timeOrigin;
  const dm = pressDom();
  const run: PressRun = S.run = { mode: 'arrive', kind: note.kind, t0: tc, axis: dm.ds.axis === 'x' ? 'x' : 'y', msg: note.msg || emptyMsg() };
  emit('boot');
  armSkip();
  at(tc + T.NAV_WATCHDOG, watchdog);
  at(tc + T.SLOW_AT, slowState);
  at(tc + T.STATUS_AT, slowStatus);
  at(tc + T.STICKER_AT, slowSticker);
  at(tc + T.NAV_CAP, navCap);
  inkStart(dm.plO, paintAt => {
    run.paint = paintAt;
    whenBuilt(C => {
      emit('commit');
      if (run.capped) return latePath();
      if (!covering()) return;
      arrived(C, paintAt);
    });
  });
}

function arrived(C: number, paintAt: number) {
  const run = S.run, dm = pressDom();
  if (run.kind !== 'lang') commitScroll();
  if (mainKind() === '404') return misprint(C);
  const minR = run.t0 + (run.axis === 'x' ? T.REVEAL_MIN_X : T.REVEAL_MIN);
  const decide = (Vp: number, v: number | null) => {
    if (S.run !== run || run.decided || !covering() || run.dropping) return;
    run.decided = true;
    let R = Math.max(minR, Math.min(C + T.IMG_WAIT, Math.max(C, Vp)));
    if (run.kind === 'lang') R = Math.max(R, paintAt + T.LANG_SNAP_MIN);
    emit('ready', { v: v == null ? null : Math.round(v), R: Math.round(R) });
    at(R, () => {
      if (S.run !== run || !covering() || run.dropping) return;
      run.snapped = true;
      setState('snap');
      register(R, T.SNAP);
      emit('snap');
      const x = run.axis === 'x';
      scheduleDrop(R + T.DROP_AFTER_SNAP, x ? T.EXIT_X : (phone() ? T.DROP_M : T.DROP), x ? 'x' : 'y');
    });
  };
  at(C + T.IMG_WAIT, () => decide(Infinity, null));
  requestAnimationFrame(() => measure(dm.el, false).then(m => decide(m.ready, m.v), () => decide(C, null)));
}

function misprint(C: number) {
  const run = S.run, lang = pageLang();
  run.snapped = true;
  setState('snap');
  jump(C);
  emit('snap');
  const stampAt = C + T.MISPRINT_AT;
  loadGlyphs().then(() => {
    if (S.run !== run || run.dropping || !printStamp(misprintHTML(lang), Math.max(stampAt, now() - 16))) return;
    at(stampAt, () => { if (!run.dropping) { setState('stamp'); emit('stamp'); } });
  });
  scheduleDrop(C + T.DROP_404_AT, phone() ? T.DROP_M : T.DROP, 'y');
}

function langInk(C: number) {
  const run = S.run, dest = run.dest, dm = pressDom();
  if (!dest || !dest.to) return;
  const pr = { kind: dest.proofKind || 'page' as const, folio: dest.folio, label: dest.label };
  dm.plO.innerHTML = plateHTML(pr, dest.to, 'o');
  dm.plK.innerHTML = plateHTML(pr, dest.to, 'k');
  play(dm.plK0, [{ translate: '0px 0px', opacity: 1 }, { translate: `${PRESS_OFFSET.LIFT[0]}px ${PRESS_OFFSET.LIFT[1]}px`, opacity: 0 }], C, T.LIFT, ease('lift'));
  inkPlates([dm.plO, ...dm.regO], O, C + T.LANG_O);
  inkPlates([dm.plK], K, C + T.LANG_K);
}
function restoreScroll(y: number) {
  const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  const top = Math.min(Math.max(0, y), max);
  getLenis()?.scrollTo(top, { immediate: true, force: true });
  window.scrollTo({ top, behavior: 'instant' });
  // the jump back is not the visitor scrolling down: the header they just used stays on screen
  document.getElementById(HEADER_ID)?.classList.remove('hide');
}

function startNav(dest: PressDest, kb: boolean) {
  const dm = pressDom(), cfg = S.cfg!;
  if (dm.ds.state === 'drop') finishIdle();
  const t = now(), from = currentKind(), lang = pageLang();
  const isLang = dest.kind === 'lang', x = !isLang && from === 'case' && dest.kind === 'case';
  const stock = (isLang ? from : dest.kind) === 'case' ? 'orange' : 'paper';
  S.run = { mode: 'nav', kind: dest.kind, t0: t, axis: x ? 'x' : 'y', dest, msg: dest.msg, kb, scrollY: window.scrollY };
  S.popTo = null;
  lenisStop();
  cancelAll(dm.el);
  Object.assign(dm.ds, { kind: dest.kind, stock, axis: S.run.axis });
  delete dm.ds.ink; delete dm.ds.bail;
  dm.stamp.hidden = dm.sticker.hidden = true; dm.stamp.innerHTML = dm.sticker.innerHTML = '';
  [dm.plO, dm.plK, dm.plK0, ...dm.regO].forEach(n => { n.style.translate = ''; });
  if (isLang) {
    const kind = dest.proofKind || 'page';
    setProof(dm, { kind }, lang, { lang, kind, folio: dest.folioOld || '', label: dest.labelOld || '' });
    dm.plO.innerHTML = dm.plK.innerHTML = '';
  } else setProof(dm, { kind: dest.kind as PressKind, folio: dest.folio, label: dest.label }, lang);
  dm.slug.textContent = cfg.host + dest.slug;
  dm.frame.hidden = false;
  setState('feed');
  dm.sheet.style.transformOrigin = x ? '0 50%' : '50% 100%';
  dm.sheet.style.willChange = 'translate';
  const feed = x ? T.FEED_X : (phone() ? T.FEED_M : T.FEED);
  play(dm.sheet, x ? [{ translate: '102% 0', rotate: `${T.FEED_X_ROT}deg` }, { translate: '0 0', rotate: '0deg' }]
    : [{ translate: '0 -105%', rotate: `${T.FEED_ROT}deg` }, { translate: '0 0', rotate: '0deg' }], t, feed, ease('feed'));
  if (!isLang) {
    inkPlates([dm.plO, ...dm.regO], O, t + (x ? T.PLATE_O_AT_X : T.PLATE_O_AT));
    inkPlates([dm.plK], K, t + (x ? T.PLATE_K_AT_X : T.PLATE_K_AT));
  }
  if (dest.kind !== '404' && dest.folio !== '??') try { cfg.prefetch(dest.path.replace(/#.*$/, '')); } catch { }
  at(t + (x ? T.NAVIGATE_AT_X : T.NAVIGATE_AT), () => navigate(t));
  at(t + T.SLOW_AT, slowState);
  at(t + T.STATUS_AT, slowStatus);
  at(t + T.STICKER_AT, slowSticker);
  at(t + T.NAV_CAP, navCap);
  at(t + T.NAV_WATCHDOG, watchdog);
}
function navigate(t: number) {
  const dm = pressDom(), run = S.run, d = run.dest;
  if (dm.ds.state !== 'feed' || !d || !S.cfg) return;
  const note: PressNote = {
    v: 1, kind: d.kind, stock: dm.ds.stock === 'orange' ? 'orange' : 'paper', axis: run.axis, folio: d.folio || '', label: d.label || '',
    path: d.path, t0: Date.now() - (now() - t), kb: !!run.kb, msg: d.msg,
  };
  if (d.kind === 'lang') Object.assign(note, { proofKind: d.proofKind, from: d.from, folioOld: d.folioOld, labelOld: d.labelOld });
  writeNote(note);
  setState('wait');
  emit('push');
  if (isFrozen()) return;
  S.cfg.push(d.path, { scroll: false });
}
/** Esc or back during the feed: no navigation. After the push Next keeps going and the page arrives on the late path. */
function cancelNav() {
  const run = S.run, dm = pressDom();
  if (run.mode !== 'nav' || !covering() || run.dropping) return;
  if (dm.ds.state === 'feed') { dropNote(); run.cancelled = true; } else run.capped = true;
  dropNow(T.SKIP_DROP);
  emit('cancel');
}

export function pressCommit(pathname: string, locale: string) {
  if (typeof window === 'undefined') return;
  const key = `${locale}|${pathname}`;
  if (S.committed === key) return;
  const prev = S.committed;
  S.committed = key;
  if (prev === null) {
    markBuilt();
    if (bootInfo()?.mode !== 'arrive' && !reduced()) {
      resetScroll();
      // a reload halfway down: the browser may still put back the old position when the page finishes loading. The page
      if (document.readyState !== 'complete') {
        const INPUT = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
        let moved = false;
        const mark = () => { moved = true; };
        INPUT.forEach(t => addEventListener(t, mark, { capture: true, passive: true }));
        addEventListener('load', () => {
          INPUT.forEach(t => removeEventListener(t, mark, { capture: true }));
          if (!moved) requestAnimationFrame(() => { if (!moved && scrollY > 0) resetScroll(); });
        }, { once: true });
      }
    }
    return;
  }
  const C = now(), run = S.run;
  if (S.popTo !== null) {
    const pop = S.popTo === location.pathname;
    S.popTo = null;
    if (pop) { emit('commit', { pop: true }); return; }
  }
  dropNote();
  emit('commit');
  if (run.mode === 'nav' && !run.cancelled && !run.arrived) {
    if (run.capped) { run.arrived = true; latePath(); return; }
    if (covering()) {
      run.arrived = true;
      if (run.kind === 'lang') { restoreScroll(run.scrollY || 0); langInk(C); }
      arrived(C, C);
      return;
    }
  }
  const langChanged = prev.split('|')[0] !== locale;
  if (!langChanged) { commitScroll(); try { pressDom().top.focus({ preventScroll: true }); } catch { /* nothing */ } }
  else focusAfter(true);
}

function onClick(e: MouseEvent) {
  const dm = pressDom(), a = interceptable(e, dm.el);
  if (!a) return;
  let url: URL; try { url = new URL(a.href, location.href); } catch { return; }
  const dest = destination(url, a.hreflang || null);
  if (!dest) return;
  e.preventDefault();
  if (covering()) return; // one navigation at a time: further activations are swallowed
  startNav(dest, e.detail === 0);
}
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !covering() || S.run.dropping) return;
  if (S.run.mode === 'nav') cancelNav(); else dropNow(T.SKIP_DROP);
}
function onPop() {
  S.popTo = location.pathname;
  const r = S.run;
  if (r.mode === 'nav' && covering() && !r.dropping) cancelNav();
}
/** Back/forward cache: never restore a covered page. */
function onShow(e: PageTransitionEvent) {
  if (!e.persisted) return;
  dropNote();
  if (pressDom().ds.state !== 'idle' || !pressDom().frame.hidden) finishIdle();
  lenisStart();
}

let refs = 0;
type DebugWindow = Window & { __PRESS_DEBUG__?: boolean; __press?: unknown };
export function installPress(cfg: PressConfig): () => void {
  S.cfg = cfg;
  if (refs++ === 0) {
    const dm = pressDom();
    loadGlyphs();
    addEventListener('click', onClick, true);
    addEventListener('keydown', onKey);
    addEventListener('popstate', onPop);
    addEventListener('pageshow', onShow);
    if (!S.started) {
      S.started = true;
      const b = bootInfo();
      if (b?.mode === 'boot' && dm.ds.state === 'boot') runBoot();
      else if (b?.mode === 'arrive' && b.note && dm.ds.state === 'arrive') runArrive(b.note);
      else emit('boot');
    }
    const w = window as DebugWindow;
    if (process.env.NODE_ENV !== 'production' || w.__PRESS_DEBUG__) {
      w.__press = {
        events: S.events, get run() { return S.run; }, timers: timersInfo,
        seek: (ms: number) => { const T1 = (S.run.t0 || 0) + ms; seekTo(pressDom().el, T1); return T1; },
      };
    }
  }
  return () => {
    if (--refs > 0) return;
    removeEventListener('click', onClick, true);
    removeEventListener('keydown', onKey);
    removeEventListener('popstate', onPop);
    removeEventListener('pageshow', onShow);
  };
}
export function pressGo(href: string) {
  const cfg = S.cfg;
  if (!cfg) { location.assign(href); return; }
  const path = cfg.localize(href);
  let url: URL; try { url = new URL(path, location.href); } catch { return; }
  if (covering()) return;
  const dest = destination(url);
  if (dest) startNav(dest, false); else cfg.push(path, { scroll: true });
}
/** Did this document arrive under a sheet (a transition that crossed a full page load)? Then the header stays put. */
export const pressArrived = () => typeof window !== 'undefined' && bootInfo()?.mode === 'arrive';
