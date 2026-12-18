/* Sticky elements (the header, the phone stack of works, the privacy contents) have no ancestor that clips or hides its
   overflow. On iPhones (WebKit) an overflow:clip ancestor makes a sticky element follow the scroll a frame late, so it
   shakes through the momentum of a swipe; a hidden or auto one makes the ancestor a scroller and the element stops
   sticking. Sideways overflow is cut by the blocks that animate in, not by the frame or the body (globals.css). */
import type { Page } from '@playwright/test';
import { test, expect, visit, waitForIdle, type Locale } from './support/fixtures';
import { PROJECTS } from '@/content/projects';

const clippingAncestors = (page: Page) => page.evaluate(() => {
  const name = (el: Element) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join('.')}` : '');
  const found: string[] = [];
  let sticky = 0;
  for (const el of document.querySelectorAll('*')) {
    if (getComputedStyle(el).position !== 'sticky') continue;
    sticky++;
    for (let a = el.parentElement; a; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.overflowX !== 'visible' || s.overflowY !== 'visible') found.push(`${name(el)} inside ${name(a)} (${s.overflowX} ${s.overflowY})`);
    }
  }
  return { sticky, found };
});

const ROUTES: [Locale, string][] = [['uk', '/'], ['en', '/works'], ['uk', `/works/${PROJECTS[0].slug}`], ['uk', '/privacy'], ['en', '/about']];

test.describe('nothing around a sticky element clips', () => {
  for (const [locale, route] of ROUTES) {
    test(`${route} (${locale})`, async ({ page }) => {
      await visit(page, locale, route);
      await waitForIdle(page);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight / 3));
      const { sticky, found } = await clippingAncestors(page);
      expect(sticky, 'the header at least is sticky').toBeGreaterThan(0);
      expect(found, 'sticky elements under a clipping ancestor').toEqual([]);
    });
  }

  test('the phone stack of works', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the stack is the phone layout of the book');
    await visit(page, 'uk');
    await waitForIdle(page);
    await page.evaluate(() => scrollTo(0, document.querySelector('#book')!.getBoundingClientRect().top + scrollY + 900));
    await expect(page.locator('#book.stacked'), 'the stack is on').toBeAttached();
    const { found } = await clippingAncestors(page);
    expect(found, 'sticky sheets or header under a clipping ancestor').toEqual([]);
  });
});
