/* Helpers for a11y-motion-layout.spec.ts. Everything here measures what a visitor gets: the rules axe reports
   (known bugs are recognised by colour or accessible name, never by CSS class), pixels around a focused control,
   and boxes on the page while it loads and scrolls. CSS hooks live in a11y-motion-layout.selectors.ts. */
import type { Locator, Page } from '@playwright/test';
import type AxeBuilder from '@axe-core/playwright';
import { STATIC_PATHS } from '@/config';
import { PROJECTS } from '@/content/projects';
import { expect, visit, waitForIdle, MESSAGES, type Locale } from './fixtures';
import { escapeRegExp } from './i18n';

type Messages = (typeof MESSAGES)[Locale];

/* ---------- pages ---------- */

/** Any unknown address shows the 404 page (the footer's «broken page» link points here). */
export const NOT_FOUND = '/oops';
/** A case address with no project behind it shows the «case missing» page, also with HTTP 404. */
export const CASE_MISSING = '/works/nope';

/** Every page of the site in one language: the static pages, one case page per project, and both 404 pages. */
export const ROUTES: readonly string[] = [...STATIC_PATHS, ...PROJECTS.map(p => `/works/${p.slug}`), NOT_FOUND, CASE_MISSING];

/** Pages with the falling Dymo labels («Чим РІЖУ»: technologies and years). */
export const STACK_ROUTES = ['/', '/about'] as const;

/**
 * Wait until a page has settled: network quiet and fonts in (generous: the first request for an image size makes the
 * server encode it), and the h1 on screen.
 */
export async function settle(page: Page): Promise<void> {
  await waitForIdle(page, { timeout: 45_000 });
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 15_000 });
}

/** Open a page (the 404 pages answer 404) and wait until it has settled. */
export async function open(page: Page, locale: Locale, route: string): Promise<void> {
  await visit(page, locale, route, { status: route === NOT_FOUND || route === CASE_MISSING ? 404 : 200 });
  await settle(page);
}

/** The list of the «Чим РІЖУ» stack, found through the heading of its section (the list's own name differs per page). */
export function stackList(page: Page, locale: Locale): Locator {
  const { stA, stB } = MESSAGES[locale].home; // the about page uses the same heading
  const heading = new RegExp(`^${escapeRegExp(stA)}\\s+${escapeRegExp(stB)}$`, 'i'); // the cut-out word is read in sentence case
  return page.getByRole('region', { name: heading }).getByRole('list').first();
}

/** The labels (technology + years) of the «Чим РІЖУ» stack. */
export const stackLabels = (page: Page, locale: Locale): Locator => stackList(page, locale).getByRole('listitem');

/* ---------- axe ---------- */

type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>;
type AxeViolation = AxeResults['violations'][number];
export type AxeNode = AxeViolation['nodes'][number];

/** One known accessibility bug: how to recognise its nodes, and the pages where a test pins it. */
export type A11yBug = {
  rule: string;
  /** Short description for test titles. */
  title: string;
  /** Reason for test.fail: what is wrong and where. */
  bug: string;
  matches: (node: AxeNode, page: { locale: Locale; route: string }) => boolean;
  /** One pinning test per entry; `desktopOnly` = why axe cannot measure it on a phone. */
  seenOn: { locale: Locale; route: string; cats?: 'off'; desktopOnly?: string }[];
};

/**
 * Accessibility bugs of the current app. The per-page scans leave out exactly these nodes, so any other violation on
 * the same page still fails; each bug is pinned by its own test marked test.fail. When a bug is fixed its test passes,
 * Playwright reports the unexpected pass, and the entry has to go.
 */
export const A11Y_BUGS: readonly A11yBug[] = [];

/** One line per offending node: rule, impact, what to fix and where. */
export const describeNode = (violation: AxeViolation, node: AxeNode): string =>
  `${violation.id} (${violation.impact}): ${violation.help}\n    at ${node.target.join(' ')}\n    ${(node.failureSummary ?? '').replace(/\s*\n\s*/g, ' ')}`;

/** Serious and critical violations of a scan, without the nodes of known bugs. */
export function seriousViolations(results: AxeResults, where: { locale: Locale; route: string }): string[] {
  return results.violations
    .filter(v => v.impact === 'serious' || v.impact === 'critical')
    .flatMap(v => v.nodes
      .filter(node => !A11Y_BUGS.some(bug => bug.rule === v.id && bug.matches(node, where)))
      .map(node => describeNode(v, node)));
}

/** Moderate and minor violations, reported as annotations only. */
export const minorViolations = (results: AxeResults): string[] =>
  results.violations.filter(v => v.impact !== 'serious' && v.impact !== 'critical').map(v => `${v.id} (${v.impact}) ×${v.nodes.length}`);

/* ---------- horizontal overflow ---------- */

/**
 * Why the page is wider than the window: [] when it fits. The page fits when documentElement.scrollWidth <= clientWidth
 * and the layout viewport is still the window's width (a phone zooms out to fit wide content).
 */
export const horizontalOverflow = (page: Page, windowWidth: number): Promise<string[]> => page.evaluate(expected => {
  const root = document.documentElement, width = root.clientWidth;
  if (root.scrollWidth <= width && width <= expected) return [];
  const sticking = [...document.body.querySelectorAll('*')]
    .map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 0 && r.right > Math.min(width, expected) + 0.5)
    .slice(0, 8)
    .map(({ el, r }) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} «${(el.textContent ?? '').trim().slice(0, 30)}» ends at ${Math.round(r.right)}px`);
  return [`the page is ${root.scrollWidth}px wide in a ${width}px window (expected ${expected}px)`, ...sticking];
}, windowWidth);

/* ---------- keyboard ---------- */

/** Describe the focused element for error messages: tag and accessible-ish name. */
const focusedNow = (page: Page) => page.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return '(nothing: the end of the page)';
  const name = el.getAttribute('aria-label') || (el as HTMLInputElement).labels?.[0]?.textContent || el.textContent || '';
  return `${el.tagName.toLowerCase()} «${name.trim().replace(/\s+/g, ' ').slice(0, 40)}»`;
});

/**
 * Press Tab until `target` has focus. Fails, with the path focus took, if Tab reaches the end of the page first
 * (so stops are checked in page order) or after `max` presses.
 */
export async function tabTo(page: Page, target: Locator, what: string, max = 90): Promise<void> {
  const path: string[] = [];
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate(el => el === document.activeElement)) return;
    const now = await focusedNow(page);
    path.push(now);
    if (now.startsWith('(nothing')) break;
  }
  throw new Error(`Tab never reached ${what}. Focus went: ${path.join(' → ')}`);
}

type Clip = { x: number; y: number; width: number; height: number };

/**
 * A screenshot of `clip` once two shots in a row are identical: the area has stopped moving (an entrance,
 * the balls after a scroll). Retried until then rather than timed per shot: a busy machine can stall a page's
 * frames, and with them a single screenshot, for seconds without anything moving.
 */
async function steadyShot(page: Page, clip: Clip, what: string): Promise<Buffer> {
  const shot = () => page.screenshot({ clip, animations: 'disabled', caret: 'hide', scale: 'css' });
  let last = await shot();
  await expect(async () => {
    const next = await shot();
    const moved = !next.equals(last);
    last = next;
    expect(moved, `the area around ${what} is still moving`).toBe(false);
  }, `the area around ${what} never stopped moving, so its focus mark cannot be compared`).toPass({ intervals: [120], timeout: 15_000 });
  return last; // the same picture as the shot before it
}

/**
 * The focused control is on screen and shows a focus mark: the pixels around it (and around its label: a custom
 * checkbox draws its mark on the label's box) change when it loses focus. Leaves the focus where it was.
 */
export async function expectVisibleFocus(page: Page, target: Locator, what: string): Promise<void> {
  await expect(target, `${what} has keyboard focus`).toBeFocused();
  const tiny = await target.evaluate(el => { const r = el.getBoundingClientRect(); return r.width <= 2 || r.height <= 2; });
  const shown = tiny ? target.locator('xpath=ancestor::label[1]') : target; // a visually hidden native input is drawn by its label
  await expect(shown, `${what} is on screen when focused`).toBeInViewport();

  // centre it, away from the sticky header and the balls rolling along the bottom of the window
  await target.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
  const clip = await target.evaluate(el => {
    const pad = 8, vw = document.documentElement.clientWidth, vh = innerHeight;
    const rects = [el, ...Array.from((el as HTMLInputElement).labels ?? [])]
      .map(e => e.getBoundingClientRect()).filter(r => r.width > 2 && r.height > 2);
    const x = Math.max(0, Math.min(...rects.map(r => r.left)) - pad), y = Math.max(0, Math.min(...rects.map(r => r.top)) - pad);
    const right = Math.min(vw, Math.max(...rects.map(r => r.right)) + pad), bottom = Math.min(vh, Math.max(...rects.map(r => r.bottom)) + pad);
    return { x, y, width: right - x, height: bottom - y };
  });
  expect(clip.width > 0 && clip.height > 0, `${what} has an area on screen`).toBe(true);

  const focused = await steadyShot(page, clip, what);
  await target.evaluate(el => (el as HTMLElement).blur());
  const unfocused = await steadyShot(page, clip, what);
  await target.focus(); // back where it was, so the next Tab continues after it
  expect(focused.equals(unfocused), `${what}: nothing on screen changes when it takes keyboard focus`).toBe(false);
}

/** The fields of the brief form, in page order, as [description, locator]. `full` = the longer brief on /contact. */
export function briefStops(form: Locator, m: Messages, full: boolean): [string, Locator][] {
  const f = m.form, x = m.formFull;
  const needs = full ? [x.c1, x.c2, x.c3, x.c4, x.c5, x.c6] : [f.c1, f.c2, f.c3, f.c4];
  const message = full ? x.fMsg : f.fMsg;
  return [
    [`the «${f.fName}» field`, form.getByRole('textbox', { name: f.fName, exact: true })],
    [`the «${f.fMail}» field`, form.getByRole('textbox', { name: f.fMail, exact: true })],
    ...needs.map((need): [string, Locator] => [`the «${need}» checkbox`, form.getByRole('checkbox', { name: need, exact: true })]),
    // a radio group is one Tab stop: its checked option
    ...(full ? [
      [`the «${x.fBud}» choice`, form.getByRole('radio', { name: x.b0, exact: true })],
      [`the «${x.fWhen}» choice`, form.getByRole('radio', { name: x.w0, exact: true })],
    ] as [string, Locator][] : []),
    [`the «${message}» field`, form.getByRole('textbox', { name: message, exact: true })],
    // the ALTCHA spam check: its label follows its state (not a robot → checking → confirmed), so found by its place
    ['the spam check', form.locator('altcha-widget').getByRole('checkbox')],
    [`the «${f.fSend}» button`, form.getByRole('button', { name: f.fSend, exact: true })],
  ];
}

/* ---------- motion ---------- */

/**
 * Content in <main> that is not on screen although the page has loaded: invisible (opacity ≈ 0 or visibility hidden),
 * scaled to nothing, clipped away by clip-path, or placed outside the page. One line per element; [] when all is there.
 * Not counted: `hiddenUntilUsed` (see a11y-motion-layout.selectors.ts), spam-trap fields hidden from everyone
 * (aria-hidden and out of the Tab order), and native checkboxes / radios drawn by their visible label.
 */
export const stuckContent = (page: Page, hiddenUntilUsed: string): Promise<string[]> => page.evaluate(byDesign => {
  const main = document.querySelector('main');
  if (!main) return ['the page has no <main>'];
  const width = document.documentElement.clientWidth;
  const opacities = new Map<Element, number>();
  const opacity = (el: Element | null): number => {
    if (!el || el === document.documentElement) return 1;
    let o = opacities.get(el);
    if (o === undefined) { o = parseFloat(getComputedStyle(el).opacity) * opacity(el.parentElement); opacities.set(el, o); }
    return o;
  };
  const inScroller = (el: Element) => {
    for (let e = el.parentElement; e && e !== main; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
    return false;
  };
  const clippedAway = (clip: string, r: DOMRect) => {
    const inset = /^inset\(([^)]*)\)/.exec(clip);
    if (!inset || r.width < 2 || r.height < 2) return false;
    const [t, rt = t, b = t, l = rt] = inset[1].split(' round ')[0].trim().split(/\s+/);
    const px = (v: string, size: number) => (v.endsWith('%') ? (parseFloat(v) / 100) * size : parseFloat(v));
    return px(t, r.height) + px(b, r.height) >= r.height - 0.5 || px(l, r.width) + px(rt, r.width) >= r.width - 0.5;
  };
  const name = (el: Element) => `${el.tagName.toLowerCase()} «${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}»`;

  const out: string[] = [];
  for (const el of main.querySelectorAll('*')) {
    if (!el.checkVisibility() || el.closest(byDesign)) continue; // not rendered (display: none, closed <details>…) or hidden by design
    if (el instanceof HTMLInputElement) {
      if (el.getAttribute('aria-hidden') === 'true' && el.tabIndex < 0) continue; // spam trap
      if ((el.type === 'checkbox' || el.type === 'radio') && Array.from(el.labels ?? []).some(l => l.checkVisibility({ opacityProperty: true }))) continue;
    }
    const r = el.getBoundingClientRect(), style = getComputedStyle(el), o = opacity(el);
    let why = '';
    if (style.visibility === 'hidden' || o < 0.1) why = `invisible (opacity ${o.toFixed(2)}, visibility ${style.visibility})`;
    else if (el instanceof HTMLElement && el.offsetWidth > 1 && el.offsetHeight > 1 && (r.width < 1 || r.height < 1)) why = `scaled to nothing (${el.offsetWidth}×${el.offsetHeight} drawn as ${r.width.toFixed(1)}×${r.height.toFixed(1)})`;
    else if (clippedAway(style.clipPath, r)) why = `clipped away (${style.clipPath})`;
    else if ((r.width || r.height) && (r.right <= 0 || r.left >= width || r.bottom + scrollY <= 0) && !inScroller(el)) { // no box (svg <defs>…): nowhere to be
      why = `outside the page (x ${Math.round(r.left)}…${Math.round(r.right)}, y ${Math.round(r.top + scrollY)})`;
    }
    if (why) out.push(`${name(el)}: ${why}`);
  }
  return out;
}, hiddenUntilUsed);

/**
 * Scroll through the whole page like a reader and report every element of <main> and the footer that moved, resized,
 * faded or appeared on the way (compared with where the page laid it out). Elements in fixed or sticky boxes are left
 * out (their page position follows the scroll). Small nudges (≤ 8px, e.g. the highlighted entry of the privacy
 * contents) are not motion. Returns one line per element; [] when nothing changed.
 */
export async function changesWhileScrolling(page: Page): Promise<string[]> {
  await page.evaluate(() => {
    const w = window as unknown as { __aml?: unknown };
    const pinned = (el: Element) => {
      for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) if (/fixed|sticky/.test(getComputedStyle(e).position)) return true;
      return false;
    };
    const els = [...document.querySelectorAll('main *, footer *')].filter(el => !pinned(el));
    type Box = [number, number, number, number, number] | null; // page x, page y, width, height, opacity %; null = not rendered
    const boxes = (): Box[] => {
      const opacities = new Map<Element, number>();
      const opacity = (el: Element | null): number => {
        if (!el || el === document.documentElement) return 1;
        let o = opacities.get(el);
        if (o === undefined) { o = parseFloat(getComputedStyle(el).opacity) * opacity(el.parentElement); opacities.set(el, o); }
        return o;
      };
      return els.map(el => {
        if (!el.checkVisibility()) return null;
        const r = el.getBoundingClientRect(), o = getComputedStyle(el).visibility === 'hidden' ? 0 : Math.round(opacity(el) * 100);
        if (!r.width && !r.height) return [0, 0, 0, 0, o]; // no box (svg <defs>…): only its opacity counts
        return [Math.round(r.left + scrollX), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height), o];
      });
    };
    const base = boxes(), seen = new Map<number, string>();
    const show = (b: Box) => (b ? `${b[0]},${b[1]} ${b[2]}×${b[3]} opacity ${b[4]}%` : 'not rendered');
    const name = (el: Element) => `${el.tagName.toLowerCase()} «${(el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}»`;
    w.__aml = {
      /** compare with the layout at load; remember the first change of every element */
      check(at: string) {
        boxes().forEach((now, i) => {
          if (seen.has(i)) return;
          const was = base[i];
          const changed = !was || !now ? was !== now : was.some((v, k) => Math.abs(v - now[k]) > (k === 4 ? 5 : 8));
          if (changed) seen.set(i, `${name(els[i])}: ${show(was)} → ${show(now)} (scrolled to ${at})`);
        });
      },
      report: () => [...seen.values()],
    };
  });
  type Probe = { check(at: string): void; report(): string[] };
  const { height, max } = await page.evaluate(() => ({ height: innerHeight, max: document.documentElement.scrollHeight - innerHeight }));
  const step = Math.max(200, Math.round(height * 0.6));
  for (let y = 0; y < max + step; y += step) {
    await page.evaluate(async to => {
      scrollTo(0, to);
      await new Promise(resolve => setTimeout(resolve, 50)); // a few frames: scroll triggers fire, a tween would start
      ((window as unknown as { __aml: Probe }).__aml).check(`${to}px`);
    }, Math.min(y, max));
  }
  await page.waitForTimeout(800); // anything started near the bottom has time to show itself
  return page.evaluate(() => {
    const probe = (window as unknown as { __aml: Probe }).__aml;
    probe.check('the end, after a pause');
    return probe.report();
  });
}

/** Boxes of every element a locator matches, relative to the page or to the window, in whole pixels. */
export const boxesOf = (target: Locator, relativeTo: 'page' | 'window' = 'page'): Promise<number[][]> =>
  target.evaluateAll((els, rel) => els.map(el => {
    const r = el.getBoundingClientRect(), dx = rel === 'page' ? scrollX : 0, dy = rel === 'page' ? scrollY : 0;
    return [Math.round(r.left + dx), Math.round(r.top + dy), Math.round(r.width), Math.round(r.height)];
  }), relativeTo);

/** Largest shift of any edge between two sets of boxes, px. */
export const largestShift = (from: number[][], to: number[][]): number =>
  Math.max(0, ...to.flatMap((box, i) => box.map((v, k) => Math.abs(v - (from[i]?.[k] ?? v)))));

/** Watch `target` for `ms` and return how far it got from `from` (largest shift of any edge, px). */
export async function driftOver(target: Locator, from: number[][], ms: number, relativeTo: 'page' | 'window' = 'page'): Promise<number> {
  let drift = 0;
  for (const end = Date.now() + ms; Date.now() < end;) {
    await target.page().waitForTimeout(100); // sampling over time: "nothing moves" has no event to wait for
    drift = Math.max(drift, largestShift(from, await boxesOf(target, relativeTo)));
  }
  return drift;
}
