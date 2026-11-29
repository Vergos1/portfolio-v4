/* The press «Відбиток»: the first-load preloader and the page transitions, on desktop and on mobile.
   - first page of a session: the sheet is up from the first paint, prints the masthead, and the stamp shows the measured
     time only when it was 1.5 s or less (and nothing above); any input skips it; a later load in the session has none;
   - a plain same-tab link to another page goes through the sheet (one push, focus at the top of the new page); modifier
     clicks, new tabs, downloads, mailto/tel, external, in-page and data-press="off" links and open dialogs keep their
     own behaviour and the overlay never moves;
   - back/forward never shows a sheet; the language switch keeps the overlay node, the scroll position and focus;
     «next project» prints on orange stock along x; the footer's broken link arrives as a misprint; a slow page gets
     «друкую…», a status, the cat sticker, the cap and the corner cat;
   - reduced motion: no sheet at all; JavaScript off: no overlay, nothing blocks; no horizontal scroll at 390.
   Timings come from the press:* events. Every test also fails on console errors (the `page` fixture). */
import type { Page } from '@playwright/test';
import { PROJECTS } from '@/content/projects';
import { PRESS_T } from '@/constants';
import { test, expect, LOCALES, MESSAGES, path, failedResource, allowConsole, visit, waitForIdle, type Locale } from './support/fixtures';
import { textContrast } from './support/a11y-interaction.helpers';
import { storeTheme } from './support/theme.helpers';
import { pressSel, recordPress, pressEvents, pressStates, bootMode, bootAt, clearPress, waitPressIdle, waitBootDone, sampleFrames } from './support/press.helpers';

const COVERING = ['boot', 'arrive', 'feed', 'wait', 'slow', 'snap', 'stamp'];
/**
 * A fresh session gets the preloader only when the boot script runs within 1.5 s of navigation start (on a loaded
 * machine it may not). Asserts that this is the reason when there is none, and skips the rest of the test.
 */
async function skipIfBootedLate(page: Page) {
  await page.waitForFunction(() => !!(window as unknown as { __pressBoot?: unknown }).__pressBoot);
  if (await bootMode(page) === 'boot') return;
  expect(await bootAt(page), 'no preloader in a fresh session: only when the boot script ran late').toBeGreaterThanOrEqual(PRESS_T.BOOT_LATE);
  test.skip(true, 'the boot script ran after 1.5 s (a loaded machine): no preloader, by design');
}
const contactLink = (page: Page, locale: Locale) =>
  page.getByRole('navigation', { name: MESSAGES[locale].common.navLabel }).getByRole('link', { name: MESSAGES[locale].common.navContact, exact: true });

test.beforeEach(async ({ page }) => { await recordPress(page); });

/* ---------- the preloader ---------- */
test.describe('preloader (fresh session)', () => {
  test.use({ pressFresh: true });

  for (const locale of LOCALES) {
    test(`prints the masthead at the first paint and a stamp only for a first screen of 1.5 s or less (${locale})`, async ({ page }) => {
      await visit(page, locale, '/works');
      await skipIfBootedLate(page);
      await waitPressIdle(page);
      // the boot script mounts it already in data-state=boot; from there it registers, drops and goes idle
      const states = await pressStates(page), ev = await pressEvents(page);
      const ready = ev.find(e => e.n === 'ready');
      expect(ready, 'press:ready').toBeTruthy();
      // registered when the first screen was ready; a first screen later than the cap drops out of register instead
      const registers = ready!.R! <= PRESS_T.CAP - PRESS_T.SNAP_BOOT;
      expect(states, JSON.stringify(ev)).toEqual(expect.arrayContaining(registers ? ['snap', 'drop', 'idle'] : ['drop', 'idle']));
      const stamped = ev.some(e => e.n === 'stamp');
      const honest = (ready!.v ?? Infinity) <= PRESS_T.STAMP_MAX_V && (ready!.R ?? Infinity) <= PRESS_T.STAMP_MAX_R;
      expect(stamped, `stamp for v=${ready!.v} R=${ready!.R}`).toBe(honest);
      if (stamped) {
        const stampEv = ev.find(e => e.n === 'stamp')!;
        expect(stampEv.v).toBe(ready!.v);
        // the drop is scheduled R + 500 ms (the timers report a little late under load, never early)
        const reveal = ev.find(e => e.n === 'reveal')!;
        expect(reveal.t - ready!.R!, 'drop 500 ms after the register with a stamp').toBeGreaterThanOrEqual(PRESS_T.DROP_BOOT_STAMP - 5);
      }
      // the page underneath is the real page, usable once the sheet is gone
      await expect(pressSel.frame(page)).toBeHidden();
      await expect(page.locator('main')).toBeVisible();
    });
  }

  test('a later load in the same session has no preloader', async ({ page }) => {
    await visit(page, 'uk', '/');
    await waitBootDone(page);
    await page.reload();
    await waitForIdle(page);
    expect(await bootMode(page)).toBe('idle');
    expect(await pressStates(page)).toEqual([]);
  });

  test('any input skips it', async ({ page }) => {
    await page.goto(path('uk', '/about'), { waitUntil: 'domcontentloaded' });
    await skipIfBootedLate(page);
    await expect(pressSel.overlay(page)).toHaveAttribute('data-state', /^(boot|snap|stamp)$/);
    await page.keyboard.press('Tab');
    await expect(pressSel.overlay(page)).toHaveAttribute('data-state', 'idle', { timeout: 1_500 });
  });

  test('no horizontal scroll while it runs', async ({ page }) => {
    await page.goto(path('uk', '/'), { waitUntil: 'domcontentloaded' });
    await skipIfBootedLate(page);
    const width = page.viewportSize()!.width;
    const sampled = await sampleFrames(page, 1500);
    expect(sampled.some(([s]) => COVERING.includes(s)), 'sampled while the sheet was up').toBe(true);
    for (const [, w] of sampled) expect(w).toBeLessThanOrEqual(width);
    await waitPressIdle(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
});

test.describe('preloader under reduced motion', () => {
  test.use({ pressFresh: true, reducedMotion: 'reduce' });
  test('never shows, and links navigate at once with focus at the top of the new page', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    expect(await bootMode(page)).toBe('idle');
    await contactLink(page, 'uk').click();
    await expect(page).toHaveURL(path('uk', '/contact'));
    expect(await pressStates(page)).toEqual([]);
    await expect(pressSel.top(page)).toBeFocused();
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, pressFresh: true });
  test('there is no overlay and nothing covers the page', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await expect(pressSel.overlay(page)).toHaveCount(0);
    await expect(page.locator('main h1')).toBeVisible();
  });
});

/* ---------- transitions ---------- */
test.describe('transitions', () => {
  for (const locale of LOCALES) {
    test(`a nav link goes through the sheet: one push, the new page at the top, focus before «skip» (${locale})`, async ({ page }) => {
      await visit(page, locale, '/works');
      await waitForIdle(page);
      const before = await page.evaluate(() => history.length);
      const link = contactLink(page, locale);
      // a second activation while covered is swallowed. Both in one task: a second real click that came late (a loaded
      // machine) would land on the new page's link after the commit and take the focus there, as any click on a link does
      await link.evaluate((a: HTMLElement) => { a.click(); a.click(); });
      await expect(page).toHaveURL(path(locale, '/contact'));
      await waitPressIdle(page);
      const ev = await pressEvents(page);
      expect(ev.filter(e => e.n === 'push')).toHaveLength(1);
      expect(await pressStates(page)).toContain('feed');
      expect(await page.evaluate(() => history.length)).toBe(before + 1);
      expect(await page.evaluate(() => scrollY)).toBe(0);
      await expect(pressSel.top(page)).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name: MESSAGES[locale].common.skip })).toBeFocused();
    });
  }

  test('links that are not a same-tab page change keep their own behaviour', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    // test links next to the real ones; a later listener records whether the press took the click, then stops it
    await page.evaluate(() => {
      const main = document.getElementById('main')!, box = document.createElement('div');
      box.id = 'e2e-links';
      box.innerHTML = [
        ['blank', '/about', 'target="_blank"'], ['download', '/about', 'download'], ['mail', 'mailto:a@b.c', ''],
        ['tel', 'tel:+380000000000', ''], ['ext', 'https://example.com/', ''], ['anchor', '#main', ''],
        ['self', location.pathname, ''], ['off', '/about', 'data-press="off"'],
      ].map(([id, href, extra]) => `<a id="e2e-${id}" href="${href}" ${extra}>${id}</a>`).join(' ');
      main.prepend(box);
      (window as unknown as { __taken: string[] }).__taken = [];
      document.addEventListener('click', e => {
        const a = (e.target as Element).closest('#e2e-links a');
        if (!a) return;
        if (e.defaultPrevented) (window as unknown as { __taken: string[] }).__taken.push(a.id);
        e.preventDefault();
      }, true);
    });
    await clearPress(page);
    for (const id of ['blank', 'download', 'mail', 'tel', 'ext', 'anchor', 'self', 'off']) await page.locator(`#e2e-${id}`).click();
    // modifier and middle clicks on a real nav link
    const real = page.locator('#e2e-off'); // same target as a real link, but a plain page link: tested with modifiers
    await real.evaluate(a => a.removeAttribute('data-press'));
    await real.click({ modifiers: ['ControlOrMeta'] });
    await real.click({ modifiers: ['Shift'] });
    await real.click({ button: 'middle' });
    // an open dialog
    await page.evaluate(() => { const d = document.createElement('dialog'); d.id = 'e2e-dialog'; document.body.append(d); d.show(); });
    await real.click();
    await page.evaluate(() => document.getElementById('e2e-dialog')?.remove());
    const frames = await sampleFrames(page, 400);
    expect(frames.every(([s]) => s === 'idle')).toBe(true);
    expect(await pressStates(page)).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { __taken: string[] }).__taken)).toEqual([]);
  });

  test('back and forward never show a sheet', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    await contactLink(page, 'uk').click();
    await waitPressIdle(page);
    await clearPress(page);
    await page.goBack();
    await expect(page).toHaveURL(path('uk', '/works'));
    await page.goForward();
    await expect(page).toHaveURL(path('uk', '/contact'));
    const frames = await sampleFrames(page, 400);
    expect(frames.every(([s]) => s === 'idle')).toBe(true);
    expect((await pressStates(page)).filter(s => COVERING.includes(s))).toEqual([]);
  });

  test('the language switch keeps the overlay, the scroll position and focus on the new language', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    await page.evaluate(() => { (document.querySelector('zine-press') as unknown as { __e2e: number }).__e2e = 1; scrollTo(0, 1200); });
    await page.waitForFunction(() => Math.abs(scrollY - 1200) < 2);
    await clearPress(page);
    // the header slides away while scrolling down: activate the link the way a keyboard user does
    await page.locator('.lang a[hreflang="en"]').evaluate((a: HTMLElement) => a.click());
    await expect(page).toHaveURL(path('en', '/works'));
    await waitPressIdle(page);
    expect(await page.evaluate(() => (document.querySelector('zine-press') as unknown as { __e2e?: number }).__e2e)).toBe(1);
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(0.8 * Math.min(1200, max));
    // the new language link, where it is on screen; on a phone it waits in the closed menu: then the top of the page
    const enLink = page.locator('.lang a[hreflang="en"]');
    await expect(await enLink.isVisible() ? enLink : pressSel.top(page)).toBeFocused();
    expect((await pressEvents(page)).filter(e => e.n === 'push')).toHaveLength(1);
  });

  test('«next project» prints on the orange stock along x, a works card on orange along y', async ({ page }) => {
    const [a, b] = PROJECTS;
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    await page.locator(`a[href$="/works/${a.slug}"]`).first().click();
    await expect(pressSel.overlay(page)).toHaveAttribute('data-stock', 'orange');
    await expect(pressSel.overlay(page)).toHaveAttribute('data-axis', 'y');
    await waitPressIdle(page);
    await expect(page).toHaveURL(path('uk', `/works/${a.slug}`));
    await waitForIdle(page);
    await clearPress(page);
    await page.locator('#cnext').click();
    await expect(pressSel.overlay(page)).toHaveAttribute('data-axis', 'x');
    await expect(pressSel.overlay(page)).toHaveAttribute('data-stock', 'orange');
    await waitPressIdle(page);
    await expect(page).toHaveURL(path('uk', `/works/${b.slug}`));
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await expect(page.locator('#wipe, .wipe')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('caseWipe'))).toBeNull();
  });

  test('the footer\'s broken link arrives as a misprint', async ({ page }) => {
    allowConsole(page, failedResource('/oops'));
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    await page.getByRole('contentinfo').getByRole('link', { name: MESSAGES.uk.common.nav404, exact: true }).click();
    await expect(page).toHaveURL(path('uk', '/oops'));
    await waitPressIdle(page);
    // Next turns this into a full page load: the arrival note carries the sheet across
    expect(await bootMode(page)).toBe('arrive');
    const states = await pressStates(page);
    expect(states).toContain('stamp');
    expect(await page.locator('main').getAttribute('data-press-kind')).toBe('404');
  });

  test('a slow page: «друкую…», a status, the cat sticker, the cap, and the corner cat until it arrives', async ({ page, isMobile }) => {
    test.skip(isMobile, 'timing of the slow state, checked once');
    // every RSC request for the next page (its prefetches too) answers 2 s after the cap
    const LATE = PRESS_T.NAV_CAP + 2_000;
    await page.route(url => url.pathname === '/contact' && url.searchParams.has('_rsc'), async route => {
      await new Promise(r => setTimeout(r, LATE));
      await route.continue().catch(() => {});
    });
    await visit(page, 'uk', '/works');
    // hydrated (the press installs then); not waitForIdle, which would wait for the delayed prefetches to land
    await page.waitForFunction(() => document.querySelector('zine-press') && performance.now() > 1_000);
    await expect.poll(async () => (await pressEvents(page)).some(e => e.n === 'boot')).toBe(true);
    await contactLink(page, 'uk').click();
    await expect(pressSel.slug(page)).toHaveText(MESSAGES.uk.press.printing, { timeout: 1_500 });
    await expect(pressSel.status(page)).toHaveText(MESSAGES.uk.press.loading.replace('{label}', MESSAGES.uk.press.labels.contact), { timeout: 1_500 });
    await expect(pressSel.sticker(page).locator('.loadcat')).toBeVisible({ timeout: 1_500 });
    // the cap: the old page is usable again, the cat goes to the corner
    await expect(pressSel.overlay(page)).toHaveAttribute('data-state', 'idle', { timeout: PRESS_T.NAV_CAP });
    await expect(pressSel.cornerCat(page)).toBeVisible();
    await expect(pressSel.status(page)).toHaveText('');
    // the late arrival: no sheet, the corner cat leaves
    await expect(page).toHaveURL(path('uk', '/contact'), { timeout: LATE + 2_000 });
    await expect(pressSel.cornerCat(page)).toHaveCount(0, { timeout: 2_000 });
  });

  // the sticker is a light card of its own: its text takes the sheet's ink, not the page's (light at night)
  for (const theme of ['light', 'dark'] as const) {
    test(`the slow-page cat sticker is readable on the orange stock (${theme} theme)`, async ({ page, isMobile }) => {
      test.skip(isMobile, 'colours, checked once');
      const slug = PROJECTS[0].slug;
      await storeTheme(page, theme);
      await page.route(url => url.pathname.endsWith(`/works/${slug}`) && url.searchParams.has('_rsc'), async route => {
        await new Promise(r => setTimeout(r, PRESS_T.NAV_CAP));
        await route.continue().catch(() => {});
      });
      await visit(page, 'uk', '/works');
      await page.waitForFunction(() => document.querySelector('zine-press') && performance.now() > 1_000);
      await page.locator(`a[href$="/works/${slug}"]`).first().click();
      await expect(pressSel.overlay(page)).toHaveAttribute('data-stock', 'orange');
      const cat = pressSel.sticker(page).locator('.loadcat');
      await expect(cat).toBeVisible({ timeout: 3_000 });
      expect(await textContrast(cat.locator('span, b, p').first()), 'its text against the card').toBeGreaterThanOrEqual(4.5);
    });
  }

  test('no horizontal scroll during a transition', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    const frames = sampleFrames(page, 1200);
    await contactLink(page, 'uk').click();
    const width = page.viewportSize()!.width;
    for (const [, w] of await frames) expect(w).toBeLessThanOrEqual(width);
    await waitPressIdle(page);
  });
});
