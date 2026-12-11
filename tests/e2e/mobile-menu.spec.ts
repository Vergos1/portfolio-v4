import type { Page } from '@playwright/test';
import { test, expect, sel, visit, waitForIdle, reducedMotion, LOCALES, MESSAGES } from './support/fixtures';
import { seriousViolations, horizontalOverflow } from './support/a11y-motion-layout.helpers';
import { storeTheme, themeState } from './support/theme.helpers';
import { NAV } from '@/config';
import { MENU_ID } from '@/constants';

const sheet = (page: Page) => page.locator(`#${MENU_ID}`);
const pageHeld = (page: Page) => page.evaluate(() => ({
  mainInert: !!document.getElementById('main')?.inert,
  footerInert: !!document.querySelector('footer')?.inert,
  held: document.documentElement.classList.contains('menu-open'),
}));
const settledMenu = (page: Page) => expect.poll(() => sheet(page).evaluate(el => {
  const still = (n: Element) => { const cs = getComputedStyle(n); return cs.opacity === '1' && (cs.transform === 'none' || cs.transform === 'matrix(1, 0, 0, 1, 0, 0)'); };
  return [el, ...el.querySelectorAll('.menu-links a > span, .menu-note')].every(still);
}), { message: 'the menu has finished moving in' }).toBe(true);

async function openMenu(page: Page) {
  await waitForIdle(page);
  await sel.menuButton(page).click();
  await expect(sel.menuButton(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(sel.menuNav(page)).toBeVisible();
}

test.describe('mobile menu', () => {
  test.beforeEach(({ isMobile }) => { test.skip(!isMobile, 'the menu is for narrow screens: the mobile project'); });

  test('opens and closes with the button and with Esc, the focus goes in and comes back', async ({ page }) => {
    await visit(page, 'uk', '/works');
    const button = sel.menuButton(page);
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(button).toHaveAttribute('aria-controls', MENU_ID);
    await expect(sel.menuNav(page), 'closed: the sheet is not there').toBeHidden();

    await openMenu(page);
    await expect(sel.langSwitch(page).getByRole('link').first(), 'the focus moves to the language switch on the sheet').toBeFocused();
    expect(await pageHeld(page)).toEqual({ mainInert: true, footerInert: true, held: true });

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(sel.menuNav(page)).toBeHidden();
    await expect(button, 'the button keeps the focus').toBeFocused();
    expect(await pageHeld(page)).toEqual({ mainInert: false, footerInert: false, held: false });

    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(sel.langSwitch(page).getByRole('link').first()).toBeFocused();
    const order: string[] = [];
    for (let i = 0; i < 8; i++) {
      order.push(await page.evaluate(() => {
        const a = document.activeElement as HTMLElement;
        return a.closest('.menu-sheet') ? 'page' : a.closest('.prefs') ? 'pref' : 'header';
      }));
      await page.keyboard.press('Tab');
    }
    expect(order.slice(0, 4), 'the switches first').toEqual(['pref', 'pref', 'pref', 'pref']);
    expect(order.indexOf('page'), 'then the pages').toBeGreaterThan(3);
    await page.keyboard.press('Escape');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(sel.menuNav(page)).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('opened half way down a page, the header and the sheet stay on screen; the switches work and the page scrolls on', async ({ page }) => {
    await visit(page, 'uk', '/about');
    await waitForIdle(page);
    const header = page.locator('header.top');
    const headerTop = () => header.evaluate(el => Math.round(el.getBoundingClientRect().top));
    // each jump waits for its own scroll event: two in one frame would read as a single move
    const jump = (y: number) => page.evaluate(v => new Promise<void>(done => { scrollTo(0, v); requestAnimationFrame(() => requestAnimationFrame(() => done())); }), y);
    // down, then a little back up, so the header is on screen again
    await expect(async () => {
      await jump(2000);
      await jump(1700);
      await expect(header).not.toHaveClass(/hide/, { timeout: 1_000 });
      expect(await headerTop()).toBe(0);
    }).toPass({ timeout: 10_000 });

    await openMenu(page);
    await settledMenu(page);
    expect(await headerTop(), 'the header stays at the top of the screen').toBe(0);
    const gap = await sheet(page).evaluate(el => el.getBoundingClientRect().top - document.querySelector('header.top')!.getBoundingClientRect().bottom);
    expect(Math.abs(gap), 'the sheet hangs right under the header').toBeLessThanOrEqual(1);
    await expect(sel.menuButton(page), 'the way out is on screen').toBeInViewport();

    await page.locator('.theme button[value="dark"]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await sel.menuButton(page).click();
    await expect(sheet(page)).toBeHidden();
    expect(await headerTop()).toBe(0);

    await openMenu(page);
    await sel.langSwitch(page).getByRole('link', { name: 'ENG' }).click();
    await expect(page).toHaveURL(/\/en\/about$/);
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator('zine-press'), 'the press sheet has left').toHaveAttribute('data-state', 'idle');
    await waitForIdle(page);
    await expect(header, 'the switch was in the header: it stays on screen').not.toHaveClass(/hide/);
    await expect.poll(headerTop).toBe(0);
    await jump(2400);
    await expect(header, 'a phone keeps its header while the page scrolls').not.toHaveClass(/hide/);
    await jump(1500);
    await expect(header, 'and still has it going back up').not.toHaveClass(/hide/);
    await expect.poll(headerTop).toBe(0);
  });

  test('the page under the open menu does not scroll', async ({ page }) => {
    await visit(page, 'uk', '/about');
    await openMenu(page);
    await settledMenu(page);
    const y = await page.evaluate(() => scrollY);
    await page.mouse.move(200, 600);
    await page.mouse.wheel(0, 900);
    await page.keyboard.press('PageDown');
    await expect.poll(() => page.evaluate(() => scrollY), { message: 'the page stays where it was', timeout: 1_500 }).toBe(y);
    await page.keyboard.press('Escape');
    await expect(sheet(page)).toBeHidden();
    await expect(async () => {
      await page.mouse.wheel(0, 900);
      expect(await page.evaluate(() => scrollY), 'closed: the page scrolls again').toBeGreaterThan(y);
    }).toPass({ timeout: 5_000 });
  });

  for (const locale of LOCALES) {
    const t = MESSAGES[locale].common;
    test(`every page is there and the current one is marked (${locale})`, async ({ page }) => {
      await visit(page, locale, '/about');
      await openMenu(page);
      const links = sel.menuNav(page).getByRole('link');
      await expect(links).toHaveText(NAV.map(([, key]) => new RegExp(`^${t[key as keyof typeof t]}$`, 'i')));
      await expect(sel.menuNav(page).getByRole('link', { name: t.navAbout, exact: true })).toHaveAttribute('aria-current', 'page');
      await expect(links.and(page.locator('[aria-current]')), 'one page is marked').toHaveCount(1);
    });
  }

  test('a link goes to its page through the press and the menu is gone there', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await openMenu(page);
    await sel.menuNav(page).getByRole('link', { name: MESSAGES.uk.common.navLab, exact: true }).click();
    await expect(page).toHaveURL(/\/lab$/);
    await expect(page.locator('zine-press'), 'the press sheet has left').toHaveAttribute('data-state', 'idle');
    await expect(sel.menuButton(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(sel.menuNav(page)).toBeHidden();
    expect(await pageHeld(page)).toEqual({ mainInert: false, footerInert: false, held: false });
    await page.mouse.move(200, 600);
    await page.mouse.wheel(0, 900);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await page.evaluate(() => scrollTo(0, 0));
    await openMenu(page);
    await expect(sel.menuNav(page).getByRole('link', { name: MESSAGES.uk.common.navLab, exact: true })).toHaveAttribute('aria-current', 'page');
  });

  test('the page you are on only closes the menu', async ({ page }) => {
    await visit(page, 'en', '/works');
    await openMenu(page);
    await sel.menuNav(page).getByRole('link', { name: MESSAGES.en.common.navWorks, exact: true }).click();
    await expect(sel.menuButton(page)).toHaveAttribute('aria-expanded', 'false');
    await expect(sel.menuNav(page)).toBeHidden();
    await expect(sel.menuButton(page)).toBeFocused();
    await expect(page).toHaveURL(/\/en\/works$/);
  });

  test('below 660 px the language and theme switches work from the open menu', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await expect(sel.langSwitch(page), 'closed: the switches wait in the menu').toBeHidden();
    await openMenu(page);
    await expect(sel.langSwitch(page)).toBeVisible();
    await sel.themeButton(page, 'dark').click();
    await expect.poll(() => themeState(page).then(s => s.attr)).toBe('dark');
    await expect(sel.menuButton(page), 'a theme change keeps the menu open').toHaveAttribute('aria-expanded', 'true');
    await sel.langSwitch(page).getByRole('link', { name: 'ENG' }).click();
    await expect(page).toHaveURL(/\/en\/works$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('zine-press')).toHaveAttribute('data-state', 'idle');
    await expect(sel.menuButton(page)).toHaveAttribute('aria-expanded', 'false');
    expect(await pageHeld(page)).toEqual({ mainInert: false, footerInert: false, held: false });
    await expect(page.locator(':focus'), 'the focus is at the start of the page, not lost').toHaveCount(1);
  });

  for (const width of [390, 360, 320]) {
    test(`the header keeps its height and the page fits the window, closed and open (${width} px)`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await visit(page, 'en', '/contact');
      await waitForIdle(page);
      const header = page.getByRole('banner');
      const closed = await header.boundingBox();
      await expect(sel.menuButton(page)).toBeInViewport({ ratio: 1 });
      expect(await horizontalOverflow(page, width)).toEqual([]);
      await openMenu(page);
      await settledMenu(page);
      expect((await header.boundingBox())?.height, 'the header is as tall open as closed').toBeCloseTo(closed?.height ?? 0, 1);
      for (const link of await sel.menuNav(page).getByRole('link').all()) await expect(link).toBeInViewport();
      expect(await horizontalOverflow(page, width)).toEqual([]);
    });
  }

  for (const theme of ['light', 'dark'] as const) {
    for (const locale of LOCALES) {
      test(`axe finds no serious violation with the menu open (${theme}, ${locale})`, async ({ page, makeAxeBuilder }) => {
        await storeTheme(page, theme);
        await visit(page, locale, '/about');
        await openMenu(page);
        await settledMenu(page);
        const results = await makeAxeBuilder().analyze();
        expect(seriousViolations(results, { locale, route: `/about, menu open, ${theme}` })).toEqual([]);
      });
    }
  }

  test('with reduced motion the sheet is there at once and gone at once', async ({ page }) => {
    await reducedMotion(page);
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    await sel.menuButton(page).click();
    expect(await sheet(page).evaluate(el => new Promise(res => requestAnimationFrame(() => {
      const cs = getComputedStyle(el);
      res({ hidden: (el as HTMLElement).hidden, transform: cs.transform, rows: [...el.querySelectorAll('.menu-links a > span')].every(s => getComputedStyle(s).opacity === '1') });
    })))).toEqual({ hidden: false, transform: 'none', rows: true });
    await page.keyboard.press('Escape');
    expect(await sheet(page).evaluate(el => (el as HTMLElement).hidden), 'gone at once').toBe(true);
  });

  test('a window wider than 980 px closes the menu', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await openMenu(page);
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect(sel.menuNav(page)).toBeHidden();
    await expect(sel.menuButton(page)).toBeHidden();
    expect(await pageHeld(page)).toEqual({ mainInert: false, footerInert: false, held: false });
  });

  test.describe('without JS', () => {
    test.use({ javaScriptEnabled: false });
    test('there is no menu button: the switches stay in the header, every page is in the footer', async ({ page }) => {
      await visit(page, 'uk', '/works');
      await expect(sel.menuButton(page)).toBeHidden();
      await expect(sel.langSwitch(page)).toBeVisible();
      const footerLinks = page.getByRole('contentinfo').getByRole('link');
      for (const [, key] of NAV) await expect(footerLinks.filter({ hasText: new RegExp(`^${MESSAGES.uk.common[key as keyof typeof MESSAGES.uk.common]}$`) })).toHaveCount(1);
    });
  });
});

test('there is no menu on a wide screen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the desktop project');
  await visit(page, 'uk', '/works');
  await waitForIdle(page);
  await expect(sel.menuButton(page)).toBeHidden();
  await expect(sel.langSwitch(page)).toBeVisible();
  await expect(sel.mainNav(page).getByRole('link')).toHaveCount(NAV.length);
});
