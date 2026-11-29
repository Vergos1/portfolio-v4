/* E2E entry point: import { test, expect, …helpers } from './support/fixtures'.
   - `page` fails the test on console errors and uncaught page errors (allow expected ones explicitly)
     and tracks in-flight requests for waitForIdle().
   - Helpers drive the site the way a visitor does and assert what a visitor sees. */
import { test as base, expect, type Locator, type Page, type Request, type Response } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomInt } from 'node:crypto';
import { MEMES_PATH, PRESS_KEYS, STORAGE_KEYS } from '@/constants';
import { escapeRegExp, path, type Locale } from './i18n';
import { sel } from './selectors';

export { expect, sel };
export { DEFAULT_LOCALE, LOCALES, MESSAGES, path, type Locale } from './i18n';

/* ---------- per-page state ---------- */

/** A console error or an uncaught exception seen on the page. `url` is where it came from. */
export type PageProblem = { kind: 'console' | 'pageerror'; text: string; url: string; where: string };
/** RegExp → tested against `text`; function → full control (see failedResource). */
export type ConsoleAllowRule = RegExp | ((problem: PageProblem) => boolean);

type PageState = { allow: ConsoleAllowRule[]; problems: PageProblem[]; inflight: Set<Request>; lastNetwork: number };
const states = new WeakMap<Page, PageState>();

const stateOf = (page: Page, caller: string) => {
  const state = states.get(page);
  if (!state) throw new Error(`${caller}: use the \`page\` fixture from tests/e2e/support/fixtures.ts`);
  return state;
};
const allowed = (rule: ConsoleAllowRule, p: PageProblem) => (rule instanceof RegExp ? rule.test(p.text) : rule(p));
const formatProblem = (p: PageProblem) => `[${p.kind}] ${p.text}${p.where ? `\n    at ${p.where}` : ''}`;

/** Allow console errors / page errors on this page for the whole test (checked when the test ends). */
export function allowConsole(page: Page, ...rules: ConsoleAllowRule[]): void {
  stateOf(page, 'allowConsole()').allow.push(...rules);
}

/**
 * Chrome logs «Failed to load resource: the server responded with a status of 404» for a 404 document.
 * Allows exactly that log for one path (e.g. '/en/oops'), not for broken images or scripts.
 */
export const failedResource = (urlPath: string, status = 404): ConsoleAllowRule => p =>
  p.kind === 'console' &&
  p.text.startsWith(`Failed to load resource: the server responded with a status of ${status}`) &&
  !!p.url && new URL(p.url).pathname === urlPath.replace(/[?#].*$/, '');

/* ---------- fixtures ---------- */

/** A made-up visitor address from the private 10.0.0.0/8 range, different for every call. */
export const visitorIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

type Options = {
  /** Expected console errors for every test in a file: test.use({ consoleAllow: [/…/] }). */
  consoleAllow: ConsoleAllowRule[];
  /**
   * The press preloader shows on the first page of a session. Every test starts in a session that has already seen it
   * (page transitions still run); test.use({ pressFresh: true }) starts a fresh session that gets the preloader.
   */
  pressFresh: boolean;
};
type Fixtures = {
  /** axe-core scan limited to WCAG 2.1 A/AA: const { violations } = await makeAxeBuilder().analyze(). */
  makeAxeBuilder: () => AxeBuilder;
};

export const test = base.extend<Options & Fixtures>({
  consoleAllow: [[], { option: true }],
  pressFresh: [false, { option: true }],

  page: async ({ page, consoleAllow, pressFresh }, use, testInfo) => {
    // each test is a visitor of its own for the brief's per-IP limits: the e2e server trusts one proxy hop and reads the
    // last X-Forwarded-For entry (TRUSTED_PROXY_HOPS, src/server/client-ip.ts), so parallel tests never share a bucket
    await page.setExtraHTTPHeaders({ 'x-forwarded-for': visitorIp() });
    if (!pressFresh) {
      await page.addInitScript(key => { try { sessionStorage.setItem(key, '1'); } catch { /* about:blank has no storage */ } }, PRESS_KEYS.seen);
    }
    const state: PageState = { allow: [...consoleAllow], problems: [], inflight: new Set(), lastNetwork: 0 };
    states.set(page, state);
    page.on('console', msg => {
      // GSAP only warns when a tween gets no targets: a selector that matched nothing is a motion bug, so it counts too
      const gsapMiss = msg.type() === 'warning' && /^GSAP target .* not found/.test(msg.text());
      if (msg.type() !== 'error' && !gsapMiss) return;
      const { url, lineNumber, columnNumber } = msg.location();
      state.problems.push({ kind: 'console', text: msg.text(), url, where: url ? `${url}:${lineNumber}:${columnNumber}` : '' });
    });
    page.on('pageerror', err => {
      state.problems.push({ kind: 'pageerror', text: `${err.name}: ${err.message}`, url: page.url(), where: err.stack ?? page.url() });
    });
    const settle = (req: Request) => { state.inflight.delete(req); state.lastNetwork = Date.now(); };
    page.on('request', req => { state.inflight.add(req); state.lastNetwork = Date.now(); });
    page.on('requestfinished', settle);
    page.on('requestfailed', settle);

    await use(page);

    const unexpected = state.problems.filter(p => !state.allow.some(rule => allowed(rule, p)));
    if (unexpected.length) {
      await testInfo.attach('console-errors.txt', { body: unexpected.map(formatProblem).join('\n\n'), contentType: 'text/plain' });
    }
    expect(unexpected.map(formatProblem), 'console errors / uncaught page errors (allow expected ones with allowConsole)').toEqual([]);
  },

  makeAxeBuilder: async ({ page }, use) => {
    await use(() => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']));
  },
});

/* ---------- reading the page ---------- */

const MEME_URL = new RegExp(`${escapeRegExp(MEMES_PATH)}/(m\\d+)\\.`);

/** Meme id ('m37') of a picture URL, also through next/image (/_next/image?url=%2Fmemes%2Fm37.jpg…); null if not a meme. */
export function memeOf(url: string): string | null {
  let decoded = url;
  try { decoded = decodeURIComponent(url); } catch { /* keep the raw URL */ }
  return MEME_URL.exec(decoded)?.[1] ?? null;
}

export type Box = { x: number; y: number; width: number; height: number };

/**
 * Layout box of an element in page coordinates: ignores scrolling and transforms (entrance animations,
 * the sticker tilt), so it says where the layout puts the element and how much room it takes.
 */
export function layoutBox(target: Locator): Promise<Box> {
  return target.evaluate(el => {
    let x = 0, y = 0;
    for (let n = el as HTMLElement | null; n; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    const { offsetWidth: width, offsetHeight: height } = el as HTMLElement;
    return { x, y, width, height };
  });
}

/* ---------- helpers ---------- */

/**
 * Open a route in a locale and check the HTTP status (default 200).
 * For an error status the browser's own «Failed to load resource» log for that document is allowed.
 */
export async function visit(page: Page, locale: Locale, route = '/', { status = 200 }: { status?: number } = {}): Promise<Response> {
  const url = path(locale, route);
  if (status >= 400) allowConsole(page, failedResource(url, status));
  const response = await page.goto(url);
  expect(response, `no response for ${url}`).not.toBeNull();
  expect(response!.status(), `HTTP status of ${url}`).toBe(status);
  return response!;
}

/**
 * Wait until the page has loaded, the network has been quiet for `quietMs` counted from this call
 * (so requests started by a scroll or click just before are caught, unlike Playwright's one-off
 * 'networkidle'), and every web font in use is ready. Costs at least `quietMs`.
 */
export async function waitForIdle(page: Page, { timeout = 15_000, quietMs = 500 }: { timeout?: number; quietMs?: number } = {}): Promise<void> {
  const state = stateOf(page, 'waitForIdle()');
  const start = Date.now(), deadline = start + timeout;
  await page.waitForLoadState('load', { timeout });
  while (state.inflight.size > 0 || Date.now() - Math.max(state.lastNetwork, start) < quietMs) {
    if (Date.now() > deadline) {
      throw new Error(`waitForIdle(): network still busy after ${timeout} ms:\n  ${[...state.inflight].map(r => r.url()).join('\n  ')}`);
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  await page.waitForFunction(() => document.fonts.status === 'loaded', undefined, { timeout: Math.max(1, deadline - Date.now()) });
}

/**
 * From now on, collects the responses that sent the browser elsewhere (3xx) or broke on the server (5xx) and the requests
 * that failed outright (an aborted load is not a broken one): documents, the client router's requests, link prefetches.
 * A 304 sends the browser nowhere: the server confirms a copy the browser already holds (the offline corgi, fetched
 * ahead on every page load, is revalidated that way).
 * Read the returned list at the end, e.g. expect(detours).toEqual([]).
 */
export function watchRedirectsAndServerErrors(page: Page): string[] {
  const seen: string[] = [];
  page.on('response', response => {
    const status = response.status();
    if ((status >= 300 && status < 400 && status !== 304) || status >= 500) seen.push(`${status} ${response.url()}`);
  });
  page.on('requestfailed', request => {
    const error = request.failure()?.errorText ?? 'failed';
    if (!error.includes('ERR_ABORTED')) seen.push(`${error} ${request.url()}`);
  });
  return seen;
}

/**
 * prefers-reduced-motion for this page. Call before visit(): the site reads it when animations start.
 * For a whole file use the built-in option instead: test.use({ reducedMotion: 'reduce' }).
 */
export async function reducedMotion(page: Page, on = true): Promise<void> {
  await page.emulateMedia({ reducedMotion: on ? 'reduce' : 'no-preference' });
}

/**
 * The language and theme switches on screen: on a phone (below 660 px) they wait in the closed menu, so the menu is
 * opened (the switches then lie across the top of its sheet). A wider page shows them in the header and is left as it is.
 */
export async function showPrefs(page: Page): Promise<void> {
  if (await sel.langSwitch(page).isVisible()) return;
  await waitForIdle(page); // hydrated, so the click is handled
  await sel.menuButton(page).click();
  await expect(sel.langSwitch(page)).toBeVisible();
}

export type CatsMode = 'on' | 'off';
let catsSeed = 0;

/**
 * Switch «котики» on or off.
 * - via 'ui' (default): clicks the footer switch like a visitor (scrolls to the footer, shows the toast)
 *   until it reports the wanted state. The page must be open.
 * - via 'storage': stores the choice under the site's storage key before the next navigation
 *   (visit / reload), so the page starts in that state with no flash. Seeds once; later clicks persist.
 */
export async function setCats(page: Page, mode: CatsMode, { via = 'ui' }: { via?: 'ui' | 'storage' } = {}): Promise<void> {
  if (via === 'storage') {
    await page.addInitScript(({ key, value, flag }) => {
      try {
        if (sessionStorage.getItem(flag)) return;
        sessionStorage.setItem(flag, '1');
        localStorage.setItem(key, value);
      } catch { /* about:blank has no storage */ }
    }, { key: STORAGE_KEYS.memes, value: mode, flag: `e2e-cats-seed-${++catsSeed}` });
    return;
  }
  const want = mode === 'on';
  await waitForIdle(page); // hydrated, so the click is handled
  await expect(async () => {
    if ((await sel.catsToggle(page, true).count() > 0) !== want) await sel.catsToggle(page).click();
    await expect(sel.catsToggle(page, want)).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
}
