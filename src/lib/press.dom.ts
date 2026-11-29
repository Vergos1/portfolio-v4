'use client';
import type { PressGlyphs, PressKind } from '@/types';
import { PRESS_TEMPLATE, PRESS_T, pressMastHTML } from '@/constants';

export type PressDom = {
  el: HTMLElement; ds: DOMStringMap; frame: HTMLElement; sheet: HTMLElement; paper: HTMLElement; proof: HTMLElement;
  plO: HTMLElement; plK: HTMLElement; plK0: HTMLElement; stamp: HTMLElement; slug: HTMLElement; sticker: HTMLElement;
  status: HTMLElement; top: HTMLElement; regO: HTMLElement[];
};

let dom: PressDom | null = null;
export function pressDom(): PressDom {
  if (dom && dom.el.isConnected) return dom;
  let el = document.querySelector<HTMLElement>('zine-press');
  if (!el) {
    el = document.createElement('zine-press');
    el.innerHTML = PRESS_TEMPLATE;
    Object.assign(el.dataset, { state: 'idle', stock: 'paper', axis: 'y', kind: 'cover' });
    document.body.prepend(el);
  }
  const $ = (s: string) => el.querySelector(s) as HTMLElement;
  dom = {
    el, ds: el.dataset, frame: $('.press-frame'), sheet: $('.press-sheet'), paper: $('.press-paper'), proof: $('.press-proof'),
    plO: $('.press-plate.press-o'), plK: $('.press-plate.press-k'), plK0: $('.press-plate.press-k0'), stamp: $('.press-stamp'),
    slug: $('.press-slug'), sticker: $('.press-sticker'), status: $('.press-status'), top: $('.press-top'),
    regO: [...el.querySelectorAll<HTMLElement>('.press-reg .press-o')],
  };
  return dom;
}

let glyphs: PressGlyphs | null = null;
let loading: Promise<PressGlyphs | null> | null = null;
export const pressGlyphs = () => glyphs;
export function loadGlyphs(): Promise<PressGlyphs | null> {
  loading ??= import('@/constants/press-glyphs').then(m => (glyphs = m.PRESS_GLYPHS), () => { loading = null; return null; });
  return loading;
}
const langOf = (lang: string): 'uk' | 'en' => (lang === 'en' ? 'en' : 'uk');

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
const mastHTML = (lang: string, plate: 'o' | 'k') => (glyphs ? pressMastHTML(glyphs.mast[langOf(lang)], plate) : '');
const pageHTML = (folio: string, label: string) =>
  `<b class="press-folio">${esc(folio)}</b>` + (label ? `<span class="press-label" style="--len:${[...label].length}">${esc(label)}</span>` : '');
export const plateHTML = (pr: { kind: PressKind; folio?: string; label?: string }, lang: string, plate: 'o' | 'k') =>
  pr.kind === 'cover' ? mastHTML(lang, plate) : pageHTML(pr.folio || '', pr.label || '');

export type ProofOld = { lang: string; kind: PressKind; folio: string; label: string };
export function setProof(d: PressDom, pr: { kind: PressKind; folio?: string; label?: string }, lang: string, old?: ProofOld | null) {
  d.proof.dataset.proof = pr.kind === 'cover' ? 'cover' : 'page';
  d.plO.innerHTML = plateHTML(pr, lang, 'o');
  d.plK.innerHTML = plateHTML(pr, lang, 'k');
  d.plK0.innerHTML = old ? plateHTML(old, old.lang, 'k') : '';
  d.plK0.hidden = !old;
}

function glyphLine(g: PressGlyphs, str: string, cls: string, em: number, track: number) {
  const S = g.stamp; let x = 0, d = '';
  for (const ch of str) {
    const gl = S.g[ch]; if (!gl) continue;
    if (gl[1]) d += `<path transform="translate(${x} 0)" d="${gl[1]}"/>`;
    x += gl[0] + track;
  }
  x = Math.max(1, x - track);
  return `<svg class="${cls}" viewBox="0 ${S.top} ${x} ${S.h}" style="width:${(x / 1000 * em).toFixed(3)}em">${d}</svg>`;
}
function stampDate(lang: string, timeZone: string) {
  try {
    const d = new Date();
    return lang === 'en'
      ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone }).format(d).toUpperCase()
      : new Intl.DateTimeFormat('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone }).format(d);
  } catch { return ''; }
}
export function timeStampHTML(v: number, lang: string, timeZone: string): string {
  if (!glyphs) return '';
  const W = glyphs.words[langOf(lang)];
  const num = new Intl.NumberFormat(lang === 'en' ? 'en-GB' : 'uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.round(v / 10) / 100);
  return glyphLine(glyphs, W.built, 'press-stamp-top', 0.36, PRESS_T.STAMP_TRACK) + glyphLine(glyphs, `${num} ${W.unit}`, 'press-stamp-num', 1, 0)
    + `<small class="press-stamp-date">${esc(stampDate(lang, timeZone))}</small>`;
}
export const misprintHTML = (lang: string) => (glyphs ? glyphLine(glyphs, glyphs.words[langOf(lang)].misprint, 'press-stamp-num', 1, 0) : '');

export const stickerHTML = (cat: string, catSrc: string, still: string) =>
  cat ? `<div class="loadcat"><img src="${esc(catSrc)}" alt=""><span>${esc(cat)}</span></div>` : `<span class="dymo">${esc(still)}</span>`;
