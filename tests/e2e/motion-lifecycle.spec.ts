import type { Locator, Page } from '@playwright/test';
import { STATIC_PATHS } from '@/config';
import { PROJECTS } from '@/content/projects';
import { test, expect, allowConsole, failedResource, visit, waitForIdle, DEFAULT_LOCALE, LOCALES, MESSAGES, path } from './support/fixtures';
import { escapeRegExp } from './support/i18n';
import {
  boxesOf, driftOver, largestShift, NOT_FOUND, open, settle, stackLabels, stackList, stuckContent,
} from './support/a11y-motion-layout.helpers';
import { HIDDEN_UNTIL_USED } from './support/a11y-motion-layout.selectors';
import { footerLinks, press, scrollTop, steady, stillWaiting, waitingBelowTheFold } from './support/motion-lifecycle.helpers';

test.describe.configure({ timeout: 90_000 });

const LOCALE = DEFAULT_LOCALE;
const m = MESSAGES[LOCALE];
const DEEP = 2_000;
const caseRoute = (slug: string) => `/works/${slug}`;
const sourceFor = (route: string) => (route === '/privacy' ? '/about' : '/privacy');
const footer = (page: Page) => page.getByRole('contentinfo');
const title = (page: Page) => page.getByRole('heading', { level: 1 }).first();

async function freshWaiting(page: Page, route: string): Promise<string[]> {
  await open(page, LOCALE, route);
  return steady(page, () => waitingBelowTheFold(page), `${route}: the content waiting for its entrance`);
}

async function expectEntranceFromTheTop(page: Page, fresh: string[]) {
  await expect(title(page)).toBeVisible();
  await expect.poll(() => scrollTop(page), { message: 'the page starts at the top' }).toBe(0);
  await expect.poll(() => waitingBelowTheFold(page), {
    message: 'content below the first screen waiting for its entrance, as on a fresh visit', timeout: 15_000,
  }).toEqual(fresh);
  if (!fresh.length) return;
  await page.locator(fresh[0]).evaluate(el => el.scrollIntoView({ block: 'center' }));
  await expect.poll(() => stillWaiting(page, fresh[0]), { message: `${fresh[0]} plays its entrance when the visitor gets there` }).toBe(false);
}

async function deepDownTo(page: Page, link: Locator) {
  await link.scrollIntoViewIfNeeded();
  expect(await scrollTop(page), 'the visitor is deep down the page').toBeGreaterThan(DEEP);
}

test.describe('a page opened from deep down another one plays its entrance from the top', () => {
  test.use({ reducedMotion: 'no-preference' });

  for (const { route, name } of footerLinks(LOCALE)) {
    test(`${route}, from the footer of a long page`, async ({ page, hasTouch }) => {
      const fresh = await freshWaiting(page, route);
      await open(page, LOCALE, sourceFor(route));
      const link = footer(page).getByRole('link', { name, exact: true });
      await deepDownTo(page, link);
      await press(link, hasTouch);
      await expect(page).toHaveURL(path(LOCALE, route));
      await expectEntranceFromTheTop(page, fresh);
    });
  }

  test('a case, from «next project» at the end of the previous case', async ({ page, hasTouch }) => {
    const [from, to] = PROJECTS;
    const fresh = await freshWaiting(page, caseRoute(to.slug));
    await open(page, LOCALE, caseRoute(from.slug));
    const next = page.getByRole('main').getByRole('link', { name: new RegExp(`^${escapeRegExp(m.case.next)}`) });
    await deepDownTo(page, next);
    await press(next, hasTouch);
    await expect(page).toHaveURL(path(LOCALE, caseRoute(to.slug)));
    await expectEntranceFromTheTop(page, fresh);
  });
});

test.describe('a page reloaded halfway down plays its entrance from the top again', () => {
  test.use({ reducedMotion: 'no-preference' });

  const routes = [...STATIC_PATHS, caseRoute(PROJECTS[0].slug), caseRoute(PROJECTS[PROJECTS.length - 1].slug)];
  for (const route of routes) {
    test(route, async ({ page }) => {
      const fresh = await freshWaiting(page, route);
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect.poll(() => scrollTop(page), { message: 'the visitor is deep down the page' }).toBeGreaterThan(DEEP);
      await page.reload();
      await settle(page);
      await expectEntranceFromTheTop(page, fresh);
    });
  }
});

test.describe('with reduced motion, a page opened from deep down another one', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const { route, name } of footerLinks(LOCALE)) {
    test(`${route} shows its content at once, from the top`, async ({ page, hasTouch }) => {
      if (route === NOT_FOUND) allowConsole(page, ...LOCALES.map(l => failedResource(path(l, route))));
      await open(page, LOCALE, sourceFor(route));
      const link = footer(page).getByRole('link', { name, exact: true });
      await deepDownTo(page, link);
      await press(link, hasTouch);
      await expect(page).toHaveURL(path(LOCALE, route));
      await expect(title(page)).toBeVisible();
      await expect.poll(() => scrollTop(page), { message: 'the page starts at the top' }).toBe(0);
      expect(await stuckContent(page, HIDDEN_UNTIL_USED), 'content still waiting for an animation').toEqual([]);
    });
  }
});

test.describe('the «Чим РІЖУ» label stack runs only while a visitor can see it', () => {
  test.use({ reducedMotion: 'no-preference' });

  async function dropThen(page: Page, then: 'scroll away' | 'hide the tab') {
    await open(page, LOCALE, '/');
    const labels = stackLabels(page, LOCALE);
    await expect(labels.first()).toBeVisible();
    const inRows = await boxesOf(labels);
    await stackList(page, LOCALE).evaluate((el, action) => new Promise<void>(done => {
      const later = (frames: number, fn: () => void): void => { requestAnimationFrame(() => (frames > 1 ? later(frames - 1, fn) : fn())); };
      el.scrollIntoView({ block: 'center' });
      later(3, () => {
        if (action === 'scroll away') window.scrollTo(0, 0);
        else {
          // headless Chrome keeps every tab visible, so the page gets the signal a background tab gets
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
          Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
          document.dispatchEvent(new Event('visibilitychange'));
        }
        later(2, done);
      });
    }), then);
    const caught = await boxesOf(labels);
    expect(largestShift(inRows, caught), 'the labels left their rows: the physics started').toBeGreaterThan(20);
    return { labels, caught };
  }

  test('it stops while the box is off screen and goes on when the visitor is back', async ({ page }) => {
    const { labels, caught } = await dropThen(page, 'scroll away');
    expect(await driftOver(labels, caught, 1_000), 'px the labels moved while off screen').toBeLessThanOrEqual(1);
    await stackList(page, LOCALE).evaluate(el => el.scrollIntoView({ block: 'center' }));
    await expect.poll(async () => largestShift(caught, await boxesOf(labels)), { message: 'the labels fall on' }).toBeGreaterThan(5);
  });

  test('it stops while the tab is in the background and goes on when the tab is back', async ({ page }) => {
    const { labels, caught } = await dropThen(page, 'hide the tab');
    expect(await driftOver(labels, caught, 1_000), 'px the labels moved in a background tab').toBeLessThanOrEqual(1);
    await page.evaluate(() => {
      const doc = document as unknown as Record<string, unknown>;
      delete doc.hidden; delete doc.visibilityState;
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => largestShift(caught, await boxesOf(labels)), { message: 'the labels fall on' }).toBeGreaterThan(5);
  });
});

test.describe('rings and balls cost nothing per frame at rest', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the «АНКЕТА» ring turns by a Web Animation, a scroll speeds it up and it eases back', async ({ page }) => {
    await open(page, LOCALE, '/');
    const ring = page.locator('.ring').first();
    const turn = () => ring.evaluate(el => {
      const a = el.getAnimations()[0];
      return a ? { running: a.playState === 'running', rate: a.playbackRate, inline: (el as SVGElement).style.transform } : null;
    });
    await expect.poll(turn, { message: 'one infinite turn, no style written per frame' }).toEqual({ running: true, rate: 1, inline: '' });
    for (let i = 0; i < 6; i++) { await page.evaluate(() => scrollBy(0, 120)); await page.waitForTimeout(16); }
    await expect.poll(async () => (await turn())?.rate ?? 1, { message: 'a scroll speeds it up' }).toBeGreaterThan(1.5);
    await expect.poll(async () => (await turn())?.rate, { message: 'and it eases back', timeout: 5_000 }).toBe(1);
  });

  test('the balls stop moving once they have rolled out, and a scroll sets them rolling again', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones have no balls');
    await open(page, LOCALE, '/');
    const balls = page.locator('.rolls .roll');
    const rolls = () => balls.evaluateAll(els => els.map(el => (el as HTMLElement).style.transform).join(' | '));
    let last = '';
    await expect.poll(async () => { const now = await rolls(); const still = !!now && now === last; last = now; return still; },
      { message: 'the balls come to rest', intervals: [700], timeout: 30_000 }).toBe(true);
    const rest = await rolls();
    await page.waitForTimeout(1_500);
    expect(await rolls(), 'nothing moves them at rest').toBe(rest);
    for (let i = 0; i < 6; i++) { await page.evaluate(() => scrollBy(0, 120)); await page.waitForTimeout(16); }
    await expect.poll(rolls, { message: 'a scroll rolls them again' }).not.toBe(rest);
  });
});

test.describe('a page already on screen when the motion code arrives', () => {
  for (const route of ['/', '/about', '/works', `/works/${PROJECTS[0].slug}`, '/cv', '/oops']) {
    test(`${route}: the first screen stays still`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __still: string[] };
        w.__still = [];
        const watch = ['#top', 'main h1', '.pagehead .lead', '#cmeta', '.e404 .msg'];
        const first = new Map<string, string>();
        const tick = () => {
          for (const s of watch) {
            const el = document.querySelector(s);
            if (!el) continue;
            const r = el.getBoundingClientRect(), o = getComputedStyle(el).opacity;
            const now = `${Math.round(r.top)}|${Math.round(r.left)}|${o}`;
            if (!first.has(s)) first.set(s, now);
            else if (first.get(s) !== now && !w.__still.some(x => x.startsWith(s))) w.__still.push(`${s}: ${first.get(s)} → ${now}`);
          }
          if (performance.now() < 4000) requestAnimationFrame(tick);
        };
        addEventListener('load', () => document.fonts.ready.then(() => requestAnimationFrame(tick)), { once: true });
      });
      await visit(page, 'uk', route, { status: route === '/oops' ? 404 : 200 });
      await waitForIdle(page);
      await page.waitForFunction(() => performance.now() > 4000);
      expect(await page.evaluate(() => (window as unknown as { __still: string[] }).__still), 'moved or faded after the first paint (top|left|opacity)').toEqual([]);
    });
  }
});
