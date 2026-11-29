'use client';
import type { PressKind, PressProof } from '@/types';
import { PRESS_KEYS } from '@/constants';
import { CV_ROUTE, caseSlugOf, routeOf } from '@/config';
import { catsOff, isCvPage } from './cats';
import { reduced } from './press.motion';
import { S, type PressDest } from './press.state';

const ss = {
  get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { } },
  del: (k: string) => { try { sessionStorage.removeItem(k); } catch { } },
};
export const pressOff = () => ss.get(PRESS_KEYS.off) === '1';

export const pageLang = () => document.documentElement.lang || 'uk';
export const mainKind = (): string => document.getElementById('main')?.dataset.pressKind || '';
export const currentKind = (): PressKind => (['cover', 'case', '404'].includes(mainKind()) ? mainKind() as PressKind : 'page');

export function proofFor(route: string, lang: string): PressProof {
  const copy = S.cfg?.copy[lang];
  const known = copy?.routes[route];
  if (known) return known;
  const slug = caseSlugOf(route);
  if (slug !== null) return copy?.cases[decodeURIComponent(slug)] ?? { kind: 'case', folio: '??', label: '' };
  return { kind: 'page', folio: '??', label: '' };
}
function slowMsg(route: string, pr: PressProof, lang: string) {
  const s = S.cfg?.copy[lang]?.strings;
  if (!s) return { printing: '', still: '', status: '', cat: '' };
  const label = pr.kind === 'cover' ? s.home : pr.label;
  return {
    printing: s.printing, still: s.still,
    status: label ? s.loading.replace('{label}', label) : s.loadingPage,
    cat: !catsOff() && !isCvPage() && route !== CV_ROUTE ? s.cat : '',
  };
}

export function destination(url: URL, hreflang?: string | null): PressDest | null {
  if (!S.cfg || url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return null;
  if (url.pathname === location.pathname && url.search === location.search) return null;
  if (document.querySelector('dialog[open]') || reduced() || pressOff()) return null;
  const from = pageLang(), here = routeOf(location.pathname), route = routeOf(url.pathname);
  const path = url.pathname + url.search + url.hash;
  if (hreflang && hreflang !== from && S.cfg.copy[hreflang]) {
    // the same page in the other language: printed in the current language, re-inked in the new one at the commit
    const old = proofFor(here, from), next = proofFor(route, hreflang);
    return {
      kind: 'lang', proofKind: currentKind(), from, to: hreflang, folio: next.folio, label: next.label,
      folioOld: old.folio, labelOld: old.label, slug: url.pathname, path, msg: slowMsg(route, next, hreflang),
    };
  }
  const pr = proofFor(route, from);
  return { ...pr, slug: url.pathname, path, msg: slowMsg(route, pr, from) };
}

/** The link a click activates, if the press may take it over (button, modifiers, target, download, opt-outs). */
export function interceptable(e: MouseEvent, overlay: Element): HTMLAnchorElement | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element | null)?.closest?.('a[href]');
  if (!(a instanceof HTMLAnchorElement) || overlay.contains(a)) return null;
  if (a.hasAttribute('download') || (a.getAttribute('target') || '_self').toLowerCase() !== '_self') return null;
  if (a.closest('[data-press="off"],[data-press="defer"]')) return null;
  return a;
}

/** The arrival note: insurance for the navigations Next turns into a full page load (the global 404, a new deploy). */
export function writeNote(note: object) { ss.set(PRESS_KEYS.arrive, JSON.stringify(note)); }
export const dropNote = () => ss.del(PRESS_KEYS.arrive);
