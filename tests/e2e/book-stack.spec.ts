/* The projects on narrow screens: a stack of sheets. A stuck sheet never goes under the header, and where a sheet is
   taller than the room under it there is no stack at all. */
import type { Page } from '@playwright/test';
import { test, expect, visit, waitForIdle } from './support/fixtures';

test.beforeEach(({ isMobile }) => { test.skip(!isMobile, 'the book becomes a stack on narrow screens'); });

const cards = (page: Page) => page.evaluate(() => {
  const header = document.querySelector('header.top')!;
  const under = header.classList.contains('hide') ? 0 : header.getBoundingClientRect().bottom;
  return [...document.querySelectorAll<HTMLElement>('#book .pg')].map(card => {
    const r = card.getBoundingClientRect();
    return { stuck: getComputedStyle(card).position === 'sticky', top: Math.round(r.top), height: Math.round(r.height), under: Math.round(under) };
  });
});

async function intoTheBook(page: Page, by: number) {
  await page.evaluate(d => scrollTo(0, document.querySelector('#book')!.getBoundingClientRect().top + scrollY + d), by);
  await page.waitForTimeout(700); // the header slides and the sheets follow it
}

test('the sheets stick under the header, or at the top once it has left', async ({ page }) => {
  await visit(page, 'uk');
  await waitForIdle(page);
  for (const by of [200, 900, 1600, 2600, 1800, 1000]) {
    await intoTheBook(page, by);
    const seen = await cards(page);
    expect(seen.some(c => c.stuck), 'a tall phone has the stack').toBe(true);
    // sheets that have reached their place (the ones still coming up are lower)
    for (const c of seen.filter(c => c.stuck && c.top < 200 && c.top > -c.height / 2)) expect(c.top, `scrolled ${by}`).toBeGreaterThanOrEqual(c.under - 2);
  }
});

test('on a short screen the sheets simply follow each other', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 420 });
  await visit(page, 'uk');
  await waitForIdle(page);
  await intoTheBook(page, 600);
  expect((await cards(page)).every(c => !c.stuck)).toBe(true);
});

for (const [width, height] of [[390, 664], [360, 640], [412, 780]]) {
  test(`with the browser's bars on, a ${width}×${height} phone still gets the stack`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await visit(page, 'uk');
    await waitForIdle(page);
    await intoTheBook(page, 900);
    expect((await cards(page)).some(c => c.stuck), 'the sheets stick').toBe(true);
  });
}
