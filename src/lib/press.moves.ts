'use client';
import { PRESS_OFFSET, PRESS_SETTLE_SCALE, PRESS_T as T, MEME } from '@/constants';
import { getLenis, resetScroll } from './lenis';
import { memeSrc } from './cats';
import { at, cancelAll, clearTimers, ease, now, phone, play, px, translateOf } from './press.motion';
import { pressDom, stickerHTML } from './press.dom';
import { S, covering, emit, reveal, setState } from './press.state';
import { pageLang } from './press.nav';

const { O, DRIFT_END, JUMP } = PRESS_OFFSET;
const d = () => pressDom();
export const lenisStop = () => { try { getLenis()?.stop(); } catch { } };
export const lenisStart = () => { try { getLenis()?.start(); } catch { } };

export function inkPlates(targets: HTMLElement[], off: readonly [number, number], start: number) {
  targets.forEach(n => {
    n.style.translate = px(off);
    play(n, [{ opacity: 0 }, { opacity: 1 }], start, 1, ease('step'));
    if (n.classList.contains('press-plate')) play(n, [{ scale: PRESS_SETTLE_SCALE }, { scale: 1 }], start, T.SETTLE, ease('settle'));
  });
}
export function freezeDrift(cancel: boolean) {
  const { plO } = d();
  plO.getAnimations().forEach(a => {
    if ((a as CSSAnimation).animationName !== 'press-drift' && a !== S.run.drift) return;
    if (cancel) { plO.style.translate = translateOf(plO); a.cancel(); } else a.pause();
  });
}
export function register(start: number, dur: number) {
  freezeDrift(true);
  const { plO, plK, regO } = d();
  [plO, plK, ...regO].forEach(n => play(n, [{ translate: translateOf(n) }, { translate: '0px 0px' }], start, dur, ease('register'), 'forwards'));
}
export function jump(start: number) {
  freezeDrift(true);
  const { plO, regO } = d();
  [plO, ...regO].forEach(n => play(n, [{ translate: translateOf(n) }, { translate: px(JUMP) }], start, T.JUMP, ease('settle'), 'forwards'));
}
export function printStamp(html: string, start: number) {
  const { stamp, paper } = d();
  if (!html) return false;
  stamp.innerHTML = html; stamp.hidden = false;
  play(stamp, [{ scale: 2.6, rotate: '-30deg', opacity: 0 }, { scale: 1, rotate: '-12deg', opacity: 0.92 }], start, T.STAMP, ease('stamp'));
  play(paper, [{ translate: '0 0' }, { translate: '0 7px' }, { translate: '0 -3px' }, { translate: '0 1px' }, { translate: '0 0' }], start + T.STAMP, T.THUD, 'linear', 'none');
  return true;
}

export function scheduleDrop(start: number, dur: number, how: 'x' | 'y', fromNow = false) {
  const run = S.run, { sheet, el } = d();
  if (run.dropping) return;
  clearTimers(r => !!r.drop);
  try { run.dropAnim?.cancel(); } catch { }
  const x = how === 'x', rot = x ? T.EXIT_X_ROT : (run.mode === 'boot' ? T.DROP_BOOT_ROT : T.DROP_ROT);
  const cs = getComputedStyle(sheet);
  const from = fromNow ? { translate: translateOf(sheet), rotate: !cs.rotate || cs.rotate === 'none' ? '0deg' : cs.rotate } : { translate: '0px 0px', rotate: '0deg' };
  sheet.style.transformOrigin = x ? '100% 50%' : '50% 0';
  sheet.style.willChange = 'translate';
  if (fromNow) el.getAnimations({ subtree: true }).forEach(a => { if ((a.effect as KeyframeEffect | null)?.target === sheet) a.cancel(); });
  run.dropAnim = play(sheet, [from, x ? { translate: '-102% 0', rotate: `${rot}deg` } : { translate: '0 105%', rotate: `${rot}deg` }], start, dur, ease('tray'), 'forwards');
  run.dropEnd = start + dur;
  const r1 = at(start, beginDrop, true);
  at(start + dur, finishIdle, true);
  if (fromNow) r1.run();
}
export const dropNow = (dur: number, how?: 'x' | 'y') => { freezeDrift(false); scheduleDrop(now(), dur, how || (d().ds.axis === 'x' ? 'x' : 'y'), true); };

function beginDrop() {
  const run = S.run, dm = d();
  if (run.dropping) return;
  run.dropping = true;
  setState('drop');
  delete dm.ds.bail; dm.el.style.removeProperty('--press-bail');
  dm.status.textContent = '';
  unarmSkip();
  reveal();
  lenisStart();
  if ((run.mode === 'arrive' || run.mode === 'nav') && !run.capped && !run.cancelled) focusAfter();
}
/** The next Tab is «До змісту», exactly like a fresh load; after a language switch, the now-current language link,
    unless it is not on screen (on a phone the switch waits in the closed menu): then the top as well. */
export function focusAfter(lang = S.run.kind === 'lang') {
  const { top } = d();
  try {
    const code = pageLang();
    const a = lang ? document.querySelector<HTMLElement>(`.lang a[hreflang="${code}"], .lang a[data-lang="${code}"]`) : null;
    (a && a.getClientRects().length ? a : top).focus({ preventScroll: true });
  } catch { }
}
export function finishIdle() {
  const dm = d(), run = S.run;
  clearTimers(); cancelAll(dm.el);
  dm.frame.hidden = true;
  delete dm.ds.ink; delete dm.ds.bail;
  dm.el.style.removeProperty('--press-bail');
  dm.sheet.style.willChange = dm.sheet.style.transformOrigin = '';
  [dm.plO, dm.plK, dm.plK0, ...dm.regO].forEach(n => { n.style.translate = ''; });
  dm.stamp.hidden = dm.sticker.hidden = true; dm.stamp.innerHTML = dm.sticker.innerHTML = '';
  dm.status.textContent = '';
  unarmSkip();
  const was = dm.ds.state;
  setState('idle');
  if (S.queue.length) reveal();
  run.dropping = false; run.done = true;
  if (was !== 'idle') emit('idle');
}
export const watchdog = () => { if (covering() || (d().ds.state === 'drop' && now() > (S.run.dropEnd || 0) + 200)) finishIdle(); };

const SKIP = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
const skipOpts = { capture: true, passive: true };
const onSkip = () => { const r = S.run; if (covering() && (r.mode === 'boot' || r.mode === 'arrive') && !r.dropping) dropNow(T.SKIP_DROP); };
export const armSkip = () => SKIP.forEach(t => addEventListener(t, onSkip, skipOpts));
export const unarmSkip = () => SKIP.forEach(t => removeEventListener(t, onSkip, skipOpts));

const stillWaiting = () => { const r = S.run; return covering() && !r.dropping && !r.snapped && !r.decided; };
export function slowState() {
  if (!stillWaiting()) return;
  const { slug, plO } = d();
  setState('slow');
  slug.textContent = S.run.msg.printing || slug.textContent;
  if (S.run.mode === 'nav') S.run.drift = play(plO, [{ translate: px(O) }, { translate: px(DRIFT_END) }], now(), T.DRIFT, ease('drift'), 'none', { iterations: Infinity, direction: 'alternate' });
}
export function slowStatus() { if (stillWaiting() && S.run.msg.status) d().status.textContent = S.run.msg.status; }
const catSrc = () => memeSrc(MEME.loading);
export function slowSticker() {
  if (!stillWaiting()) return;
  const { sticker } = d(), m = S.run.msg;
  sticker.innerHTML = stickerHTML(m.cat, catSrc(), m.still);
  sticker.hidden = false;
  play(sticker.firstElementChild, [{ scale: 2.2, rotate: '-24deg', opacity: 0 }, { scale: 1, rotate: '2deg', opacity: 1 }], now(), T.STICKER, ease('stamp'));
}
export function navCap() {
  const r = S.run, { sticker } = d();
  if (!covering() || r.dropping || r.snapped) return;
  r.capped = true;
  const cat = !sticker.hidden && r.msg.cat && !document.getElementById('loadcat');
  dropNow(phone() ? T.DROP_M : T.DROP);
  if (cat) {
    const lc = document.createElement('div');
    lc.className = 'loadcat'; lc.id = 'loadcat'; lc.setAttribute('role', 'status');
    const im = document.createElement('img'); im.src = catSrc(); im.alt = '';
    const sp = document.createElement('span'); sp.textContent = r.msg.cat;
    lc.append(im, sp);
    document.body.appendChild(lc);
  }
}
export function latePath() {
  if (S.run.kind !== 'lang') commitScroll();
  document.getElementById('main')?.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: T.LATE_FADE, easing: 'linear' });
  const lc = document.getElementById('loadcat');
  lc?.animate?.([{ translate: '0 0', opacity: 1 }, { translate: '0 40px', opacity: 0 }], { duration: T.STICKER_OUT, easing: ease('lift'), fill: 'forwards' })
    .finished.then(() => lc.remove(), () => {});
  focusAfter();
}
export function commitScroll() {
  let target: HTMLElement | null = null;
  try { if (location.hash.length > 1) target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { }
  if (!target) { resetScroll(); return; }
  const y = Math.max(0, target.getBoundingClientRect().top + scrollY - 10);
  getLenis()?.scrollTo(y, { immediate: true, force: true });
  window.scrollTo({ top: y, behavior: 'instant' });
}
