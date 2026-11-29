/* Page motion over a page's life, on both projects. The motion code does not depend on the language: Ukrainian only.
   - A page opened from deep down another one (a client-side navigation from the footer, «next project» at the end of
     a case) or reloaded halfway down starts at the top, nothing throws (ScrollTrigger used to crash a case page that
     way), and its scroll-triggered entrances wait below the first screen exactly as on a fresh visit, then play when
     the visitor scrolls to them. (The case opened from deep down /works: works-cases.spec.ts.)
   - With reduced motion the same visits show the page from the top with its content on screen at once.
   - The «Чим РІЖУ» label stack runs Matter.js only while the box is on screen and the tab is visible.
   - The rings turn by a Web Animation (a scroll only changes its rate); the balls' ticker rests when they do.
   Every test also fails on console errors and uncaught page errors (the `page` fixture). */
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

// two page loads and a navigation per test on a machine shared with other browsers: allow time, never retries
test.describe.configure({ timeout: 90_000 });

const LOCALE = DEFAULT_LOCALE;
const m = MESSAGES[LOCALE];
/** Deep enough that the previous page's scroll position lies past most of the next page's triggers. */
const DEEP = 2_000;
const caseRoute = (slug: string) => `/works/${slug}`;
/** A long page to leave from: privacy, or the about page when privacy is where the visitor goes. */
const sourceFor = (route: string) => (route === '/privacy' ? '/about' : '/privacy');
const footer = (page: Page) => page.getByRole('contentinfo');
const title = (page: Page) => page.getByRole('heading', { level: 1 }).first();

/** A fresh visit of `route`, once the entrance that starts by itself is over: what waits below the first screen. */
async function freshWaiting(page: Page, route: string): Promise<string[]> {
  await open(page, LOCALE, route);
  return steady(page, () => waitingBelowTheFold(page), `${route}: the content waiting for its entrance`);
}

/**
 * The page has just been opened from deep down another page, or reloaded there: it is at the top, below the first
 * screen exactly what waits on a fresh visit still waits, and the first of it plays once the visitor scrolls to it.
 */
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

/** The visitor scrolls down to a link at the end of a long page: the window is now deep down. */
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

  // every page with room to scroll; the first and the last case (a case page used to crash here)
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
      // arriving at the 404 page logs its own 404 (the document and the client router's request for it): expected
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

  /**
   * Bring the stack on screen, so its labels start to fall, and three frames later, with the labels still in the air,
   * take it away from the visitor (`then`). Returns where the labels are two frames after that, once the page has
   * reacted, after checking they had left their rows.
   */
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
      delete doc.hidden; delete doc.visibilityState; // back to the browser's own (visible) state
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(async () => largestShift(caught, await boxesOf(labels)), { message: 'the labels fall on' }).toBeGreaterThan(5);
  });
});

/* Scroll velocity (lib/scroll-motion): the rings turn on the compositor and the balls' ticker rests when they do. */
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
    // they roll in after the load and come to rest (their ticker takes itself off)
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

/* A full load with no sheet up (a reload or a new tab later in the session): the motion code is lazy and arrives after the
   page is on screen. It must not hide and replay what the visitor already sees: the header, the page head, the first
   screen of a case stay where they were painted (lib: usePressReveal `late`, initZine `late`). */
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
        // from when the web fonts are in (a font swap is layout, not motion; the motion code arrives later, after hydration)
        addEventListener('load', () => document.fonts.ready.then(() => requestAnimationFrame(tick)), { once: true });
      });
      await visit(page, 'uk', route, { status: route === '/oops' ? 404 : 200 });
      await waitForIdle(page);
      await page.waitForFunction(() => performance.now() > 4000);
      expect(await page.evaluate(() => (window as unknown as { __still: string[] }).__still), 'moved or faded after the first paint (top|left|opacity)').toEqual([]);
    });
  }
});
