import { test as base, expect, type Locator, type Page, type Request, type Response } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomInt } from 'node:crypto';
import { MEMES_PATH, PRESS_KEYS, STORAGE_KEYS } from '@/constants';
import { escapeRegExp, path, type Locale } from './i18n';
import { sel } from './selectors';

export { expect, sel };
export { DEFAULT_LOCALE, LOCALES, MESSAGES, path, type Locale } from './i18n';

export type PageProblem = { kind: 'console' | 'pageerror'; text: string; url: string; where: string };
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

export function allowConsole(page: Page, ...rules: ConsoleAllowRule[]): void {
  stateOf(page, 'allowConsole()').allow.push(...rules);
}

export const failedResource = (urlPath: string, status = 404): ConsoleAllowRule => p =>
  p.kind === 'console' &&
  p.text.startsWith(`Failed to load resource: the server responded with a status of ${status}`) &&
  !!p.url && new URL(p.url).pathname === urlPath.replace(/[?#].*$/, '');

export const visitorIp = () => `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;

type Options = {
  consoleAllow: ConsoleAllowRule[];
  /**
   * The press preloader shows on the first page of a session. Every test starts in a session that has already seen it
   * (page transitions still run); test.use({ pressFresh: true }) starts a fresh session that gets the preloader.
   */
  pressFresh: boolean;
};
type Fixtures = {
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
      await page.addInitScript(key => { try { sessionStorage.setItem(key, '1'); } catch { } }, PRESS_KEYS.seen);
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

const MEME_URL = new RegExp(`${escapeRegExp(MEMES_PATH)}/(m\\d+)\\.`);

export function memeOf(url: string): string | null {
  let decoded = url;
  try { decoded = decodeURIComponent(url); } catch { }
  return MEME_URL.exec(decoded)?.[1] ?? null;
}

export type Box = { x: number; y: number; width: number; height: number };

export function layoutBox(target: Locator): Promise<Box> {
  return target.evaluate(el => {
    let x = 0, y = 0;
    for (let n = el as HTMLElement | null; n; n = n.offsetParent as HTMLElement | null) { x += n.offsetLeft; y += n.offsetTop; }
    const { offsetWidth: width, offsetHeight: height } = el as HTMLElement;
    return { x, y, width, height };
  });
}

export async function visit(page: Page, locale: Locale, route = '/', { status = 200 }: { status?: number } = {}): Promise<Response> {
  const url = path(locale, route);
  if (status >= 400) allowConsole(page, failedResource(url, status));
  const response = await page.goto(url);
  expect(response, `no response for ${url}`).not.toBeNull();
  expect(response!.status(), `HTTP status of ${url}`).toBe(status);
  return response!;
}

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

export async function reducedMotion(page: Page, on = true): Promise<void> {
  await page.emulateMedia({ reducedMotion: on ? 'reduce' : 'no-preference' });
}

export async function showPrefs(page: Page): Promise<void> {
  if (await sel.langSwitch(page).isVisible()) return;
  await waitForIdle(page); // hydrated, so the click is handled
  await sel.menuButton(page).click();
  await expect(sel.langSwitch(page)).toBeVisible();
}

export type CatsMode = 'on' | 'off';
let catsSeed = 0;

export async function setCats(page: Page, mode: CatsMode, { via = 'ui' }: { via?: 'ui' | 'storage' } = {}): Promise<void> {
  if (via === 'storage') {
    await page.addInitScript(({ key, value, flag }) => {
      try {
        if (sessionStorage.getItem(flag)) return;
        sessionStorage.setItem(flag, '1');
        localStorage.setItem(key, value);
      } catch { }
    }, { key: STORAGE_KEYS.memes, value: mode, flag: `e2e-cats-seed-${++catsSeed}` });
    return;
  }
  const want = mode === 'on';
  await waitForIdle(page);
  await expect(async () => {
    if ((await sel.catsToggle(page, true).count() > 0) !== want) await sel.catsToggle(page).click();
    await expect(sel.catsToggle(page, want)).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 10_000 });
}
