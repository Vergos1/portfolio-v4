/* Helpers for motion-lifecycle.spec.ts: how much of a page is still waiting for its entrance, and how a visitor
   leaves a page from deep down it. Measured like a visitor sees the page: opacity, clipping and size on screen. */
import type { Locator, Page } from '@playwright/test';
import { NAV } from '@/config';
import { MESSAGES, type Locale } from './fixtures';
import { NOT_FOUND } from './a11y-motion-layout.helpers';
import { HIDDEN_UNTIL_USED } from './a11y-motion-layout.selectors';

/**
 * Elements of <main> still waiting for their entrance: invisible (opacity < 0.1 or visibility hidden), clipped away
 * by clip-path or scaled to nothing. Each as a CSS path from <main> (`main > :nth-child(3) > …`), in page order.
 * Without `only`: every such element whose top is below the first screen. With `only` (a path): that element, if it
 * is still waiting. Left out: what is not rendered at all, and what is hidden by design until it is used
 * (HIDDEN_UNTIL_USED: the «sent» stamp, the cursor label, the page shade, the timeline fill, the cats-off stand-ins).
 */
const waiting = (page: Page, only?: string): Promise<string[]> => page.evaluate(({ byDesign, only }) => {
  const main = document.querySelector('main');
  if (!main) return ['the page has no <main>'];
  const opacities = new Map<Element, number>();
  const opacity = (el: Element | null): number => {
    if (!el || el === document.documentElement) return 1;
    let o = opacities.get(el);
    if (o === undefined) { o = parseFloat(getComputedStyle(el).opacity) * opacity(el.parentElement); opacities.set(el, o); }
    return o;
  };
  const clippedAway = (clip: string, r: DOMRect) => {
    const inset = /^inset\(([^)]*)\)/.exec(clip);
    if (!inset || r.width < 2 || r.height < 2) return false;
    const [t, rt = t, b = t, l = rt] = inset[1].split(' round ')[0].trim().split(/\s+/);
    const px = (v: string, size: number) => (v.endsWith('%') ? (parseFloat(v) / 100) * size : parseFloat(v));
    return px(t, r.height) + px(b, r.height) >= r.height - 0.5 || px(l, r.width) + px(rt, r.width) >= r.width - 0.5;
  };
  const isWaiting = (el: Element) => {
    const r = el.getBoundingClientRect(), style = getComputedStyle(el);
    if (style.visibility === 'hidden' || opacity(el) < 0.1) return true;
    if (el instanceof HTMLElement && el.offsetWidth > 1 && el.offsetHeight > 1 && (r.width < 1 || r.height < 1)) return true;
    return clippedAway(style.clipPath, r);
  };
  const pathOf = (el: Element) => {
    const steps: string[] = [];
    for (let e: Element = el; e !== main && e.parentElement; e = e.parentElement) steps.unshift(`:nth-child(${[...e.parentElement.children].indexOf(e) + 1})`);
    return ['main', ...steps].join(' > ');
  };
  const candidates = only ? [document.querySelector(only)].filter((el): el is Element => !!el) : [...main.querySelectorAll('*')];
  return candidates
    .filter(el => el.checkVisibility() && !el.closest(byDesign))
    .filter(el => only || el.getBoundingClientRect().top + scrollY >= innerHeight)
    .filter(isWaiting)
    .map(pathOf);
}, { byDesign: HIDDEN_UNTIL_USED, only });

/** Content below the first screen that waits for the visitor to scroll to it (CSS paths, page order). */
export const waitingBelowTheFold = (page: Page): Promise<string[]> => waiting(page);

/** Is the element at `path` (from waitingBelowTheFold) still waiting for its entrance? */
export const stillWaiting = async (page: Page, path: string): Promise<boolean> => (await waiting(page, path)).length > 0;

/**
 * Reads `measure` until two readings 600 ms apart agree: entrances that start on their own (not on the scroll) have
 * finished. Sampling over time, because «nothing changes any more» has no event to wait for.
 */
export async function steady<T>(page: Page, measure: () => Promise<T>, what: string, timeout = 20_000): Promise<T> {
  const deadline = Date.now() + timeout;
  let last = JSON.stringify(await measure());
  for (;;) {
    await page.waitForTimeout(600);
    const now = await measure(), json = JSON.stringify(now);
    if (json === last) return now;
    if (Date.now() > deadline) throw new Error(`${what} is still changing after ${timeout} ms`);
    last = json;
  }
}

export const scrollTop = (page: Page): Promise<number> => page.evaluate(() => Math.round(window.scrollY));

/** Tap on the phone, click with the mouse on the desktop. */
export const press = (target: Locator, touch: boolean): Promise<void> => (touch ? target.tap() : target.click());

/** The footer «Pages» column: every main page (config NAV), then privacy and the deliberately broken link to the 404. */
export function footerLinks(locale: Locale): { route: string; name: string }[] {
  const common = MESSAGES[locale].common;
  const label = (key: string) => {
    const text = (common as Record<string, unknown>)[key];
    if (typeof text !== 'string') throw new Error(`footerLinks(): common.${key} is not a message`);
    return text;
  };
  return [
    ...NAV.map(([route, key]) => ({ route, name: label(key) })),
    { route: '/privacy', name: common.navPrivacy },
    { route: NOT_FOUND, name: common.nav404 },
  ];
}
