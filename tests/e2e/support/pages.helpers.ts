import type { Locator, Page } from '@playwright/test';
import { memeOf } from './fixtures';

export async function pictureOf(img: Locator): Promise<{ meme: string | null; loaded: boolean }> {
  const { url, loaded } = await img.evaluate((el: HTMLImageElement) => ({ url: el.currentSrc || el.src, loaded: el.complete && el.naturalWidth > 0 }));
  return { meme: memeOf(url), loaded };
}

export async function memePictures(page: Page): Promise<string[]> {
  const urls = await page.locator('img').evaluateAll(imgs => (imgs as HTMLImageElement[]).map(img => img.currentSrc || img.src));
  return urls.map(memeOf).filter((id): id is string => id !== null);
}

export const topOf = (target: Locator): Promise<number> => target.evaluate(el => el.getBoundingClientRect().top);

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

export const isUncovered = (target: Locator): Promise<boolean> =>
  target.evaluate(el => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!hit && el.contains(hit);
  });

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
        if (r.width <= 1 && r.height <= 1 && s.overflow === 'hidden') return;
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

export const litEntries = (entries: Locator): Promise<number[]> =>
  entries.evaluateAll(els => els.flatMap((el, i) => {
    const bg = getComputedStyle(el).backgroundColor;
    return bg === 'transparent' || /^rgba\(.*,\s*0\)$/.test(bg) ? [] : [i];
  }));

/* ---------- printing ---------- */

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
