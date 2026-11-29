/* Layout shift while the page loads (CLS), where Lighthouse does not look: the 404 page centres its message column, so
   any change in the column's height (a font swapping in with other widths) moves the h1. The browser's own
   layout-shift entries are summed from the first paint until the fonts are in and the page has settled, against the
   site's budget (CLS < 0.05). Measured 2026-11-22: uk 0.000, en 0.014 (the header's mono line and the serif's
   line breaks as the fonts swap in); before the message width went from ch to em: uk 0.022.
   Every test also fails on console errors (the `page` fixture). */
import { PROJECTS } from '@/content/projects';
import { test, expect, visit, waitForIdle, LOCALES, MESSAGES } from './support/fixtures';

const CLS_BUDGET = 0.05;

for (const locale of LOCALES) {
  test(`the 404 page does not shift while its fonts load (${locale})`, async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __cls: number };
      w.__cls = 0;
      new PerformanceObserver(list => {
        for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await visit(page, locale, '/oops', { status: 404 });
    await waitForIdle(page);
    await page.waitForFunction(() => performance.now() > 3000);
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls), 'layout shift score').toBeLessThan(CLS_BUDGET);
  });
}

/* The case viewer holds the page still: the scrollbar it hides comes back as padding (--scroll-gap) for exactly as long
   as the page is held (html.modal-open), so nothing moves sideways when it opens or closes (on Windows the bar is ~14 px).
   Headless Chrome hides scrollbars, so the viewer is made to measure a 14 px one, and every frame of the close checks that
   the page never stands held without the padding (that frame is the sideways jump). */
test('the case page does not move sideways when the viewer closes', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones have overlay scrollbars');
  await visit(page, 'uk', `/works/${PROJECTS[0].slug}`);
  await waitForIdle(page);
  await page.evaluate(() => {
    const real = Object.getOwnPropertyDescriptor(window, 'innerWidth')!.get!.bind(window);
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => real() + 14 }); // a 14 px scrollbar
  });
  const viewer = page.locator('dialog#viewer');
  await page.locator('#cprint').click();
  await expect(viewer).toHaveAttribute('open', '');
  await page.evaluate(() => {
    const w = window as unknown as { __held: string[] };
    w.__held = [];
    const root = document.documentElement;
    const tick = () => {
      if (root.classList.contains('modal-open')) w.__held.push(getComputedStyle(root).paddingRight);
      if (w.__held.length < 120) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await viewer.getByRole('button', { name: MESSAGES.uk.case.vClose, exact: true }).click();
  await expect(viewer).not.toHaveAttribute('open', '');
  await expect(page.locator('html.modal-open')).toHaveCount(0);
  const held = await page.evaluate(() => (window as unknown as { __held: string[] }).__held);
  expect(held.length, 'frames with the page held').toBeGreaterThan(0);
  expect([...new Set(held)], 'while held, the hidden scrollbar is made up for in every frame').toEqual(['14px']);
});
