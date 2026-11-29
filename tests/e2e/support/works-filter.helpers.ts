/* Helpers for works-filter.spec.ts: the wall of «Роботи» read frame by frame while a filter animates it.
   The recorder runs inside the page on requestAnimationFrame, so every painted frame is sampled, and it presses the
   filter buttons itself at exact times (a press from the test runner would arrive frames late). */
import type { Page } from '@playwright/test';
import { slots } from '@/components/sections/works/works-wall/works-wall.layout';
import type { ProjectType } from '@/types';

export type Filter = 'all' | ProjectType;

/** CSS hooks of the wall: what roles and names cannot reach (a card that is off the wall, its stamp, its print). */
export const WALL = '.wall';
export const CARD = '.wcard';
export const OFF = 'is-off';
export const BUTTON = (f: Filter) => `.filters button[data-f="${f}"]`;

export type Card = {
  slug: string; off: boolean; display: string; opacity: number; pointer: string;
  x: number; y: number; w: number; h: number;
  /** slug of the card under this card's centre (elementFromPoint), null if the centre is off screen or not a card */
  hit: string | null;
  /** opacity of the print, of its first text line, and how much of its cover is clipped away (%) */
  print: number; text: number; coverClip: number;
  /** opacity of the NDA stamp, if the card has one */
  stamp: number | null;
  /** inline style of the card without its custom properties (--rot, --col) */
  inline: string;
};
export type Frame = { t: number; scrollY: number; wallH: number; wallInline: string; overflowX: number; cards: Card[] };

/**
 * Record every animation frame for `ms`, pressing filters at the given times (ms from the start). Frame 0 is the wall
 * as it was seen before any press: a press is made in the next frame at the earliest, and its frame is sampled after it.
 * With `whenRevealing`, the recording (and its clock) starts at the first frame where a print is still being taped on
 * (its text not shown yet); the page may still be loading when it is called.
 */
export function record(page: Page, ms: number, presses: { at: number; f: Filter }[], whenRevealing = false): Promise<Frame[]> {
  return page.evaluate(({ ms, presses, whenRevealing, hooks }) => new Promise<Frame[]>(resolve => {
    let wall: HTMLElement, cards: HTMLElement[] = [];
    const custom = (el: HTMLElement) => [...Array(el.style.length)].map((_, i) => el.style[i]).filter(p => !p.startsWith('--'))
      .map(p => `${p}:${el.style.getPropertyValue(p)}`).join(';');
    const opacityOf = (el: Element | null) => (el ? parseFloat(getComputedStyle(el).opacity) : 1);
    const clipOf = (el: HTMLElement | null) => { const m = el && /inset\(0px 0px ([\d.]+)%/.exec(el.style.clipPath || ''); return m ? parseFloat(m[1]) : 0; };
    const sample = (t: number): Frame => ({
      t: Math.round(t), scrollY: window.scrollY, wallH: wall.getBoundingClientRect().height, wallInline: custom(wall),
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cards: cards.map(c => {
        const cs = getComputedStyle(c), r = c.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        let hit: string | null = null;
        if (cs.display !== 'none' && cx > 0 && cy > 0 && cx < innerWidth && cy < innerHeight) {
          hit = document.elementFromPoint(cx, cy)?.closest<HTMLElement>(hooks.card)?.dataset.slug ?? null;
        }
        const nda = c.querySelector('.nda');
        return {
          slug: c.dataset.slug!, off: c.classList.contains(hooks.off), display: cs.display, opacity: parseFloat(cs.opacity), pointer: cs.pointerEvents,
          x: r.left, y: r.top, w: r.width, h: r.height, hit,
          print: opacityOf(c.querySelector('.pr')), text: opacityOf(c.querySelector('.bd > *')), coverClip: clipOf(c.querySelector('.cv')),
          stamp: nda ? opacityOf(nda) : null, inline: custom(c),
        };
      }),
    });
    const button = (f: string) => document.querySelector<HTMLButtonElement>(hooks.button.replace('%s', f))!;
    const revealing = () => cards.some(c => (c.querySelector<HTMLElement>('.pr')?.style.transform ?? '') !== '' && opacityOf(c.querySelector('.bd > *')) < 0.5);
    const frames: Frame[] = [];
    let t0 = -1, next = 0;
    const tick = (now: number) => {
      if (t0 < 0) {
        const found = document.querySelector<HTMLElement>(hooks.wall);
        if (found) { wall = found; cards = [...found.querySelectorAll<HTMLElement>(hooks.card)]; }
        if (!found || (whenRevealing && !revealing())) { requestAnimationFrame(tick); return; }
        t0 = now;
        frames.push(sample(0));
        requestAnimationFrame(tick);
        return;
      }
      const t = now - t0;
      while (next < presses.length && t >= presses[next].at) button(presses[next++].f).click();
      frames.push(sample(t));
      if (t < ms) requestAnimationFrame(tick); else resolve(frames);
    };
    requestAnimationFrame(tick);
  }), { ms, presses, whenRevealing, hooks: { wall: WALL, card: CARD, off: OFF, button: BUTTON('%s' as Filter) } });
}

/** The filter has finished: no flip runs (the wall and the cards carry no inline styles but their slots). */
export async function settled(page: Page): Promise<void> {
  await page.waitForFunction(({ wall, card }) => {
    const w = document.querySelector<HTMLElement>(wall)!;
    const clean = (el: HTMLElement) => [...Array(el.style.length)].every((_, i) => el.style[i].startsWith('--'));
    return clean(w) && [...w.querySelectorAll<HTMLElement>(card)].every(clean);
  }, { wall: WALL, card: CARD }, { timeout: 10_000 });
  // and one more painted frame, so a callback at the very end of the flip has run
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
}

/** Share of the smaller box that two boxes cover together. */
export function overlap(a: Card, b: Card): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.min(a.w * a.h, b.w * b.h);
}

/** Expected width of each shown card from its slot (works-wall.layout.ts) and the wall's grid tracks. */
export function expectedWidths(page: Page, shown: number): Promise<number[]> {
  const spans = slots(shown).map(s => Number(/span (\d+)/.exec(s.col)![1]));
  return page.evaluate(({ wall, spans }) => {
    const cs = getComputedStyle(document.querySelector(wall)!);
    const tracks = cs.gridTemplateColumns.split(' ').map(parseFloat), gap = parseFloat(cs.columnGap) || 0;
    // the 12-column grid takes the slots; the 2- and 1-column grids (≤ 1000 px) put every card in one track
    return spans.map(s => { const n = tracks.length === 12 ? s : 1; return n * tracks[0] + (n - 1) * gap; });
  }, { wall: WALL, spans });
}
