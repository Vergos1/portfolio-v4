import type { Page } from '@playwright/test';
import { STATIC_PATHS } from '@/config';
import { PROJECTS } from '@/content/projects';
import { test, expect, path, sel, visit, waitForIdle, MESSAGES, type Locale } from './support/fixtures';
import { visualMasks, visualSel } from './support/visual.selectors';
import { storeTheme } from './support/theme.helpers';

test.use({ reducedMotion: 'reduce' });
test.describe.configure({ timeout: 90_000 });
const IDLE = { timeout: 45_000 };
const SHOT_TIMEOUT = 30_000;

type Route = { route: string; status?: number };

const ROUTES: Record<Locale, Route[]> = {
  uk: [
    ...STATIC_PATHS.map(route => ({ route })),
    ...PROJECTS.map(p => ({ route: `/works/${p.slug}` })),
    { route: '/oops', status: 404 },
    { route: '/works/nope', status: 404 },
  ],
  en: [{ route: '/' }, { route: '/works' }],
};

const shotName = (locale: Locale | `${Locale}-night`, route: string) => `${locale}-${route === '/' ? 'home' : route.slice(1).replace(/\//g, '-')}.png`;

/**
 * Loads every picture now, lazy ones included, and waits until each one is decoded.
 * Returns the pictures that failed, so a broken image never ends up in a baseline.
 */
const loadAllPictures = (page: Page) => page.evaluate(async () => {
  const imgs = [...document.images];
  for (const img of imgs) if (img.loading === 'lazy') img.loading = 'eager';
  await Promise.all(imgs.map(img => img.complete ? undefined : new Promise(done => {
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
  })));
  await Promise.all(imgs.map(img => img.decode().catch(() => undefined)));
  return imgs.filter(img => !img.naturalWidth).map(img => img.currentSrc || img.src);
});

/**
 * A full-page capture resizes the viewport behind the scenes. The browser then picks the srcset candidates again,
 * preferring sizes it already has (the same cover is used at several sizes on a page), so a picture can grow
 * by a fraction of a pixel and the page by one row. One throwaway capture lets the page settle into that state,
 * so the compared capture is the same on every run. On a busy machine Chrome now and then fails a capture
 * («Unable to capture screenshot»); toHaveScreenshot retries its own captures, so this one is retried too.
 */
async function settleForFullPageCapture(page: Page) {
  await expect(async () => {
    await page.screenshot({ fullPage: true, scale: 'css' });
  }, 'the throwaway full-page capture').toPass({ timeout: SHOT_TIMEOUT });
  await waitForIdle(page, IDLE);
}

const NIGHT_ROUTES: Route[] = [
  { route: '/' }, { route: '/works' }, { route: '/works/tesma' }, { route: '/about' }, { route: '/contact' },
  { route: '/lab' }, { route: '/cv' }, { route: '/oops', status: 404 },
];

const SUITES: { title: string; locale: Locale; routes: Route[]; night: boolean }[] = [
  ...(Object.entries(ROUTES) as [Locale, Route[]][]).map(([locale, routes]) => ({ title: `visual (${locale})`, locale, routes, night: false })),
  { title: 'visual (uk, night theme)', locale: 'uk', routes: NIGHT_ROUTES, night: true },
];

for (const { title, locale, routes, night } of SUITES) {
  test.describe(title, () => {
    for (const { route, status = 200 } of routes) {
      test(`${path(locale, route)} looks like its baseline`, async ({ page }) => {
        if (night) await storeTheme(page, 'dark');
        await visit(page, locale, route, { status });
        if (night) await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(sel.clock(page), 'the header clock ticks once the page is hydrated').toHaveText(/\d\d:\d\d$/);

        expect(await loadAllPictures(page), 'pictures that failed to load').toEqual([]);
        await waitForIdle(page, IDLE);
        await settleForFullPageCapture(page);

        await expect(page).toHaveScreenshot(shotName(night ? `${locale}-night` : locale, route), { fullPage: true, mask: visualMasks(page), timeout: SHOT_TIMEOUT });
      });
    }
  });
}

const LABEL_STACKS = [
  { route: '/', name: MESSAGES.uk.home.stList },
  { route: '/about', name: MESSAGES.uk.about.stB },
];

async function routeMiss(page: Page): Promise<number> {
  const centres = await visualSel.processCircles(page).evaluateAll(circles => circles.map(c => {
    const r = c.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }));
  const ends = await visualSel.processRoute(page).evaluate((route: SVGPathElement) => {
    const toScreen = route.getScreenCTM(), length = route.getTotalLength();
    if (!toScreen || !length) return [];
    return [0, length].map(at => { const p = route.getPointAtLength(at).matrixTransform(toScreen); return [p.x, p.y]; });
  });
  if (centres.length < 2 || ends.length < 2) return Infinity;
  const gap = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  return Math.max(gap(ends[0], centres[0]), gap(ends[1], centres[centres.length - 1]));
}

test.describe('visual (reduced motion)', () => {
  for (const { route, name } of LABEL_STACKS) {
    test(`${route}: the label stack stays still when it scrolls into view`, async ({ page }) => {
      await visit(page, 'uk', route);
      await waitForIdle(page, IDLE);
      const labels = page.getByRole('list', { name, exact: true });
      await expect(labels.getByRole('listitem').first(), 'the stack is a list of labels').toBeVisible();
      const layout = () => labels.getByRole('listitem').evaluateAll(items => items.map(li => {
        const r = li.getBoundingClientRect(), list = li.parentElement!.getBoundingClientRect();
        return `${Math.round(r.left - list.left)},${Math.round(r.top - list.top)}`;
      }));
      const still = await layout();

      await labels.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1_500); // a still list must not move; falling labels have moved by then
      expect(await layout(), 'label positions inside the stack').toEqual(still);
    });
  }

  test('/: the process route runs through the step circles, also after the screen is turned and turned back', async ({ page }) => {
    await visit(page, 'uk', '/');
    await waitForIdle(page, IDLE);
    const message = (when: string) => `${when}: distance from each end of the route to its circle, px`;
    expect(await routeMiss(page), message('as the page is laid out')).toBeLessThan(2);

    const { width, height } = page.viewportSize()!;
    await page.setViewportSize({ width: height, height: width });
    await expect.poll(() => routeMiss(page), { message: message('turned') }).toBeLessThan(2);
    await page.setViewportSize({ width, height });
    await expect.poll(() => routeMiss(page), { message: message('turned back') }).toBeLessThan(2);
  });
});
