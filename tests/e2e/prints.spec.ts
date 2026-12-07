import type { Locator } from '@playwright/test';
import { test, expect, LOCALES, MESSAGES, sel, visit } from './support/fixtures';

test.describe.configure({ timeout: 60_000 });

const LIFT = { x: -4, y: -8 };

type Point = { x: number; y: number };

/**
 * Where the print is once it has stopped moving: the same box on `reads` reads in a row, 150 ms apart. Six reads
 * (most of a second) tell a print that has landed from one easing out of its entrance.
 */
async function restingAt(print: Locator, reads = 6): Promise<Point> {
  let last: Point | null = null, still = 0;
  await expect.poll(async () => {
    const b = await print.boundingBox();
    const now = b && { x: b.x, y: b.y };
    still = now && last && Math.abs(now.x - last.x) < 0.25 && Math.abs(now.y - last.y) < 0.25 ? still + 1 : 0;
    last = now;
    return still;
  }, { message: 'the print comes to rest', intervals: [150], timeout: 20_000 }).toBeGreaterThanOrEqual(reads - 1);
  return last!;
}

const offsetFrom = async (print: Locator, from: Point): Promise<Point | null> => {
  const b = await print.boundingBox();
  return b && { x: Math.round(b.x - from.x), y: Math.round(b.y - from.y) };
};

test.describe('taped prints on the home page', () => {
  test.skip(({ isMobile }) => isMobile, 'a phone has no hover');

  for (const locale of LOCALES) {
    const m = MESSAGES[locale].home;
    for (const [where, caption] of [['the hero', m.capHero], ['«about»', m.capAb1]] as const) {
      test(`the print in ${where} lifts under the mouse and settles back (${locale})`, async ({ page }) => {
        await visit(page, locale, '/');
        await expect(sel.clock(page)).toHaveText(/\d\d:\d\d$/, { timeout: 20_000 });
        const print = page.getByRole('figure', { name: caption, exact: true });
        await print.evaluate(el => el.scrollIntoView({ block: 'center' }));
        await expect(print).toHaveCSS('opacity', '1', { timeout: 20_000 });
        const rest = await restingAt(print);

        await print.hover();
        await expect.poll(() => offsetFrom(print, rest), { message: `moves ${-LIFT.x}px left and ${-LIFT.y}px up under the mouse`, timeout: 10_000 }).toEqual(LIFT);
        await page.mouse.move(1, 1);
        await expect.poll(() => offsetFrom(print, rest), { message: 'settles back when the mouse leaves', timeout: 10_000 }).toEqual({ x: 0, y: 0 });
      });
    }
  }
});
