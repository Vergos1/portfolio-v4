/* «Відбиток»: the boot script. Inline, the first child of <body> (components/layout/press), so <zine-press> exists at the
   first paint, before any bundle: §5 of the press spec, 1:1 with the top of design/prototype/assets/transition.js.
   - decides the mode: 'boot' (first page of the session: the preloader), 'arrive' (a full page load that a transition
     started: the sheet is already covering) or 'idle'; fails open (any error → idle, the page is never blocked);
   - mounts the overlay from PRESS_TEMPLATE, with the masthead of this locale or the proof from the arrival note;
   - installs the first-screen readiness listeners before any image starts loading.
   lib/press adopts the element and runs the rest. Not in the @/constants barrel: server only (the masthead outlines). */
import type { PressBoot, PressNote } from '@/types';
import { PRESS_GLYPHS } from './press-glyphs';
import { PRESS_T, PRESS_TEMPLATE, pressMastHTML } from './press';
import { PRESS_KEYS, RETIRED_STORAGE_KEYS } from './storage';

type BootConfig = {
  tpl: string; mo: string; mk: string; host: string; keys: typeof PRESS_KEYS; retired: readonly string[];
  ttl: number; late: number; cross: number; bail: number;
};
type BootWindow = Window & { __pressBoot?: PressBoot };
type LoadedImg = HTMLImageElement & { __pressLoaded?: number };
type SaveData = Navigator & { connection?: { saveData?: boolean } };

/* Runs in the browser as `(${pressBoot})(config)`: self-contained, no imports, no helpers from the bundler. */
function pressBoot(c: BootConfig) {
  const d = document, now = () => performance.now(), t = now();
  const boot: PressBoot = { mode: 'idle', note: null, fontsAt: 0, t };
  (window as BootWindow).__pressBoot = boot;
  const loaded = (e: Event) => { const x = e.target as LoadedImg | null; if (x && x.tagName === 'IMG' && !x.__pressLoaded) x.__pressLoaded = now(); };
  d.addEventListener('load', loaded, true);
  d.addEventListener('error', loaded, true);
  try { d.fonts.addEventListener('loadingdone', () => { boot.fontsAt = now(); }); } catch { }
  try {
    const ss = sessionStorage, ls = localStorage, k = c.keys;
    if (new URLSearchParams(location.search).get('press') === 'off') ss.setItem(k.off, '1');
    const raw = ss.getItem(k.arrive);
    ss.removeItem(k.arrive);
    let note: PressNote | null = null;
    if (raw) {
      const n = JSON.parse(raw) as PressNote | null;
      if (n && n.v === 1 && Date.now() - n.t0 <= c.ttl && n.path === location.pathname + location.search + location.hash) note = n;
    }
    const off = ss.getItem(k.off) === '1', reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const conn = (navigator as SaveData).connection;
    if (!reduce && !off && note) { boot.mode = 'arrive'; boot.note = note; }
    else if (!reduce && !off && !(conn && conn.saveData) && d.visibilityState === 'visible' && t < c.late
      && !ss.getItem(k.seen) && Date.now() - (+(ls.getItem(k.at) || 0)) >= c.cross) boot.mode = 'boot';
    ss.setItem(k.seen, '1');
    if (boot.mode === 'boot') ls.setItem(k.at, String(Date.now()));
    c.retired.forEach(key => ls.removeItem(key));
  } catch { boot.mode = 'idle'; boot.note = null; }

  const el = d.createElement('zine-press');
  try {
    el.innerHTML = c.tpl;
    const q = (s: string) => el.querySelector(s) as HTMLElement, ds = el.dataset, frame = q('.press-frame'), n = boot.note;
    Object.assign(ds, { state: 'idle', stock: 'paper', axis: 'y', kind: 'cover' });
    const page = (folio: string, label: string) => {
      const b = d.createElement('b'); b.className = 'press-folio'; b.textContent = folio;
      const out = [b];
      if (label) { const s = d.createElement('span'); s.className = 'press-label'; s.style.setProperty('--len', String([...label].length)); s.textContent = label; out.push(s); }
      return out;
    };
    const plate = (sel: string, html: string | null, nodes: HTMLElement[] | null) => {
      const p = q(sel); if (html !== null) p.innerHTML = html; else if (nodes) p.append(...nodes);
    };
    if (boot.mode !== 'idle') {
      let bail = c.bail - t;
      if (boot.mode === 'boot') {
        plate('.press-plate.press-o', c.mo, null); plate('.press-plate.press-k', c.mk, null);
        Object.assign(ds, { state: 'boot', ink: 'boot', kind: 'cover' });
      } else if (n) {
        const lang = n.kind === 'lang', kind = lang ? n.proofKind || 'page' : n.kind, cover = kind === 'cover';
        q('.press-proof').dataset.proof = cover ? 'cover' : 'page';
        plate('.press-plate.press-o', cover ? c.mo : null, cover ? null : page(n.folio, n.label));
        plate('.press-plate.press-k', cover ? c.mk : null, cover ? null : page(n.folio, n.label));
        if (lang && !cover && n.folioOld) { plate('.press-plate.press-k0', null, page(n.folioOld, n.labelOld || '')); q('.press-plate.press-k0').hidden = false; }
        Object.assign(ds, { state: 'arrive', ink: lang ? 'lang' : 'arrive', kind: n.kind, stock: n.stock === 'orange' ? 'orange' : 'paper', axis: n.axis === 'x' ? 'x' : 'y' });
        bail = n.t0 + c.bail - Date.now();
      }
      ds.bail = '';
      el.style.setProperty('--press-bail', Math.round(Math.max(0, bail)) + 'ms');
      q('.press-slug').textContent = c.host + location.pathname;
      frame.hidden = false;
    }
    d.body.prepend(el);
    // the bail's delay was computed on this clock: anchor it here, so a late first frame cannot postpone the failsafe
    if (boot.mode !== 'idle') frame.getAnimations().forEach(a => { if ((a as CSSAnimation).animationName === 'press-bail') a.startTime = t; });
  } catch {
    boot.mode = 'idle'; boot.note = null;
    el.remove();
  }
}

export function pressBootScript(locale: 'uk' | 'en', host: string): string {
  const m = PRESS_GLYPHS.mast[locale];
  const config: BootConfig = {
    tpl: PRESS_TEMPLATE, mo: pressMastHTML(m, 'o'), mk: pressMastHTML(m, 'k'), host, keys: PRESS_KEYS,
    retired: RETIRED_STORAGE_KEYS, ttl: PRESS_T.ARRIVE_TTL, late: PRESS_T.BOOT_LATE, cross: PRESS_T.CROSS_TAB, bail: PRESS_T.BAIL,
  };
  return `(${pressBoot.toString()})(${JSON.stringify(config).replace(/</g, '\\u003c')})`;
}
