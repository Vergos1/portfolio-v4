/* Helpers for pages.spec.ts (About, CV, privacy, 404): what a visitor sees of those pages that the shared
   fixtures do not cover — the letters a cut-out draws, where a jump lands, what lights up in the privacy
   contents, what the print-out holds.
   The CSS hooks this spec uses (the rolling balls, the 404 cut-out, the About placeholder card) are shared with
   other specs, so they live in `sel` (selectors.ts); layoutBox() and memeOf() come from the fixtures. */
import type { Locator, Page } from '@playwright/test';
import { memeOf } from './fixtures';

/* ---------- pictures ---------- */

/** Which meme a picture shows and whether it has really loaded (a broken picture reports loaded: false). */
export async function pictureOf(img: Locator): Promise<{ meme: string | null; loaded: boolean }> {
  const { url, loaded } = await img.evaluate((el: HTMLImageElement) => ({ url: el.currentSrc || el.src, loaded: el.complete && el.naturalWidth > 0 }));
  return { meme: memeOf(url), loaded };
}

/** Meme ids of every picture on the page, shown or not (pictures the page holds at all). */
export async function memePictures(page: Page): Promise<string[]> {
  const urls = await page.locator('img').evaluateAll(imgs => (imgs as HTMLImageElement[]).map(img => img.currentSrc || img.src));
  return urls.map(memeOf).filter((id): id is string => id !== null);
}

/* ---------- geometry ---------- */

/** Distance from the top of the window to the top of the element now, in px. */
export const topOf = (target: Locator): Promise<number> => target.evaluate(el => el.getBoundingClientRect().top);

/**
 * Top of the element once the page has stopped scrolling (smooth scrolling eases out): the same value
 * on three reads in a row, 150 ms apart.
 */
export async function settledTop(target: Locator, { timeout = 20_000 }: { timeout?: number } = {}): Promise<number> {
  const deadline = Date.now() + timeout;
  let last = await topOf(target), still = 0;
  while (still < 3) {
    if (Date.now() > deadline) throw new Error(`settledTop(): the page was still scrolling after ${timeout} ms (top ${last}px)`);
    await new Promise(resolve => setTimeout(resolve, 150));
    const top = await topOf(target);
    still = Math.abs(top - last) < 0.5 ? still + 1 : 0;
    last = top;
  }
  return last;
}

/** Whether a visitor can see the middle of the element, i.e. nothing (a sticky header, a sticker) lies over it. */
export const isUncovered = (target: Locator): Promise<boolean> =>
  target.evaluate(el => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && el.contains(hit);
  });

/* ---------- what the page draws ---------- */

/**
 * Text as drawn on screen, generated content included: cut-out letters are painted by CSS (::before),
 * so they are not in the page text. Hidden parts (display: none, visibility: hidden, screen-reader-only
 * text) draw nothing; `display: contents` wrappers draw their children.
 */
export function drawnText(target: Locator): Promise<string> {
  return target.evaluate(root => {
    const out: string[] = [];
    const generated = (el: Element, pseudo: '::before' | '::after') => {
      const s = getComputedStyle(el, pseudo);
      if (s.display === 'none' || s.visibility !== 'visible' || !s.content || s.content === 'none' || s.content === 'normal') return;
      out.push(s.content.replace(/^"([\s\S]*)"$/, '$1'));
    };
    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.parentElement && getComputedStyle(node.parentElement).visibility === 'visible') out.push(node.textContent ?? '');
        return;
      }
      if (!(node instanceof Element)) return;
      const s = getComputedStyle(node);
      if (s.display === 'none') return;
      if (s.display !== 'contents') {
        const r = node.getBoundingClientRect();
        if (r.width <= 1 && r.height <= 1 && s.overflow === 'hidden') return; // screen-reader-only text
      }
      generated(node, '::before');
      node.childNodes.forEach(walk);
      generated(node, '::after');
    };
    if (getComputedStyle(root).display !== 'contents' && !root.checkVisibility()) return '';
    walk(root);
    return out.join('').replace(/\s+/g, ' ').trim();
  });
}

/**
 * Indexes of the entries that are lit up (any background but transparent). A fading entry still counts,
 * so poll until the transition is over.
 */
export const litEntries = (entries: Locator): Promise<number[]> =>
  entries.evaluateAll(els => els.flatMap((el, i) => {
    const bg = getComputedStyle(el).backgroundColor;
    return bg === 'transparent' || /^rgba\(.*,\s*0\)$/.test(bg) ? [] : [i];
  }));

/* ---------- printing ---------- */

/**
 * Count every attempt to print: window.print() is replaced by a counter before the page's own scripts run,
 * and `beforeprint` events count too (a print dialog would fire one). Call before visit().
 * Returns a reader for the count.
 */
export async function watchPrinting(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const w = window as Window & { __pagesSpecPrints?: number };
    w.__pagesSpecPrints = 0;
    const count = () => { w.__pagesSpecPrints = (w.__pagesSpecPrints ?? 0) + 1; };
    window.print = count;
    addEventListener('beforeprint', count);
  });
  return () => page.evaluate(() => (window as Window & { __pagesSpecPrints?: number }).__pagesSpecPrints ?? 0);
}

/** A4 in PostScript points (1/72 inch): 210 × 297 mm. */
export const A4 = { width: (210 / 25.4) * 72, height: (297 / 25.4) * 72 } as const;

/**
 * Pages of a PDF made by Chrome (page.pdf): the size of each page in points, read from the page objects
 * (Chrome writes them uncompressed). Throws if the page tree's /Count disagrees with the pages found.
 */
export function pdfPages(pdf: Buffer): { width: number; height: number }[] {
  const text = pdf.toString('latin1');
  if (!text.startsWith('%PDF-')) throw new Error('pdfPages(): not a PDF');
  const box = (obj: string) => {
    const m = /\/MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*\]/.exec(obj);
    return m ? { width: +m[3] - +m[1], height: +m[4] - +m[2] } : null;
  };
  const objects = text.split(/\bendobj\b/);
  const tree = objects.find(obj => /\/Type\s*\/Pages\b/.test(obj));
  const inherited = tree ? box(tree) : null;
  const pages = objects.filter(obj => /\/Type\s*\/Page(?![A-Za-z])/.test(obj)).map(obj => {
    const size = box(obj) ?? inherited;
    if (!size) throw new Error('pdfPages(): a page without a /MediaBox');
    return size;
  });
  const count = tree ? Number(/\/Count\s+(\d+)/.exec(tree)?.[1]) : NaN;
  if (count !== pages.length) throw new Error(`pdfPages(): the page tree says /Count ${count}, found ${pages.length} page objects`);
  return pages;
}
