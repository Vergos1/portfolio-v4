/* Scroll entrances whose trigger line sits inside the screen must not show their content first and then hide it to play
   the entrance (the case «results» cells appeared, vanished and pasted in again). Every frame while the visitor scrolls
   down, no animated block may go from visible to hidden. */
import { PROJECTS } from '@/content/projects';
import { test, expect, visit, waitForIdle } from './support/fixtures';

test.use({ reducedMotion: 'no-preference' });

const CASE = `/works/${PROJECTS.find(p => !p.nda)?.slug ?? PROJECTS[0].slug}`;

test('case page: results cells and the next-project cover never show, vanish and come back while scrolling', async ({ page, isMobile }) => {
  test.skip(isMobile, 'wheel scrolling; the entrance code is the same on phones');
  await visit(page, 'uk', CASE);
  await waitForIdle(page);
  await page.evaluate(() => {
    const els = [...document.querySelectorAll<HTMLElement>('.give .gv, .cnext .r img')];
    const seen = els.map(() => 0);
    const drops: string[] = [];
    (window as unknown as { __drops: string[] }).__drops = drops;
    const tick = () => {
      els.forEach((el, i) => {
        const r = el.getBoundingClientRect();
        const onScreen = r.bottom > 0 && r.top < innerHeight;
        const s = getComputedStyle(el), m = new DOMMatrixReadOnly(s.transform === 'none' ? undefined : s.transform);
        const visible = onScreen && +s.opacity > 0.9 && Math.abs(m.m41) < 2;
        if (seen[i] && !visible && onScreen) drops.push(`${el.className || el.tagName} #${i} at scrollY ${Math.round(scrollY)}`);
        if (visible) seen[i] = 1;
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 160); await page.waitForTimeout(60); }
  await page.waitForTimeout(1500);
  const drops = await page.evaluate(() => (window as unknown as { __drops: string[] }).__drops);
  expect(drops, 'blocks that were on screen and then hid to replay their entrance').toEqual([]);
});

test('the label stack starts and lands even when the layout above it shifts after load', async ({ page, isMobile }) => {
  test.skip(isMobile, 'wheel scrolling; the start logic is the same on phones');
  await visit(page, 'uk', '/');
  await waitForIdle(page);
  // the page above the stack grows after everything was measured (a late font, image or pin)
  await page.evaluate(() => { const d = document.createElement('div'); d.style.height = '600px'; document.querySelector('.stack')!.before(d); });
  const box = page.locator('.phys').first();
  // smooth scrolling: step by step and let each step land, so the box stops on screen instead of being overshot
  const topOfBox = async () => (await box.boundingBox())?.y ?? 0;
  for (let i = 0; i < 60 && (await topOfBox()) > 250; i++) {
    await page.mouse.wheel(0, 160);
    let last = NaN;
    await expect.poll(async () => { const y = await topOfBox(), still = Math.abs(y - last) < 1; last = y; return still; }, { intervals: [60] }).toBe(true);
  }
  await expect.poll(topOfBox, { message: 'the box is on screen' }).toBeLessThan(500);
  await expect.poll(() => box.evaluate(el => {
    const r = el.getBoundingClientRect();
    return [...el.querySelectorAll('.dymo')].every(l => { const q = l.getBoundingClientRect(); return q.bottom > r.top && q.top < r.bottom; });
  }), { message: 'every label has landed in the box', timeout: 3000 }).toBe(true);
});
