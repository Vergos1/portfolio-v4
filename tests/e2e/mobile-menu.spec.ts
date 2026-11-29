/* The menu on narrow screens (≤ 980 px): «Меню» at the end of the header row and a sheet of every page under it.
   - A disclosure button: aria-expanded, aria-controls = the sheet; opening moves the focus to the first stop on the sheet
     (the language switch where it lies across the sheet's top, below 660 px; else the first page), the
     button or Esc close it and the focus goes back to the button; while it is open the page under it is inert and
     does not scroll.
   - Every page of the header navigation is there, the current one marked (aria-current="page"), in both languages.
   - A link goes to its page through the press and the menu is gone there; the page you are on only closes it.
   - Below 660 px the language and theme switches lie across the sheet's top and work from there.
   - The header keeps its height and the page never gets wider than the window, closed or open (390, 360, 320 px).
   - axe, WCAG 2.1 A/AA, with the menu open, day and night: no serious or critical violation.
   - Reduced motion: the sheet is there at once and gone at once. A window wider than 980 px closes it.
   - Without JS there is no button: the header keeps the switches and the footer every page.
   - At 1440 px (desktop project) there is no menu at all.
   Every test also fails on console errors (the `page` fixture). */
import type { Page } from '@playwright/test';
import { test, expect, sel, visit, waitForIdle, reducedMotion, LOCALES, MESSAGES } from './support/fixtures';
import { seriousViolations, horizontalOverflow } from './support/a11y-motion-layout.helpers';
import { storeTheme, themeState } from './support/theme.helpers';
import { NAV } from '@/config';
import { MENU_ID } from '@/constants';

/** The sheet itself (a CSS hook: it has no role of its own; its <nav> is sel.menuNav). */
const sheet = (page: Page) => page.locator(`#${MENU_ID}`);
/** Is the rest of the page inert, and is it held (html.menu-open: overflow hidden)? */
const pageHeld = (page: Page) => page.evaluate(() => ({
  mainInert: !!document.getElementById('main')?.inert,
  footerInert: !!document.querySelector('footer')?.inert,
  held: document.documentElement.classList.contains('menu-open'),
}));
/** The sheet's motion has ended: the sheet, its words and the note are in place and fully drawn. */
const settledMenu = (page: Page) => expect.poll(() => sheet(page).evaluate(el => {
  const still = (n: Element) => { const cs = getComputedStyle(n); return cs.opacity === '1' && (cs.transform === 'none' || cs.transform === 'matrix(1, 0, 0, 1, 0, 0)'); };
  return [el, ...el.querySelectorAll('.menu-links a > span, .menu-note')].every(still);
}), { message: 'the menu has finished moving in' }).toBe(true);

async function openMenu(page: Page) {
  await waitForIdle(page); // hydrated, so the click is handled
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
    // below 660 px the language / theme cell lies across the sheet's top: the focus starts there, as the eye does
    await expect(sel.langSwitch(page).getByRole('link').first(), 'the focus moves to the language switch on the sheet').toBeFocused();
    expect(await pageHeld(page)).toEqual({ mainInert: true, footerInert: true, held: true });

    await button.click();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(sel.menuNav(page)).toBeHidden();
    await expect(button, 'the button keeps the focus').toBeFocused();
    expect(await pageHeld(page)).toEqual({ mainInert: false, footerInert: false, held: false });

    // from the keyboard: Enter opens, Esc closes and gives the focus back to the button
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(sel.langSwitch(page).getByRole('link').first()).toBeFocused();
    // Tab goes on in the order the sheet shows: УКР, ENG, День, Ніч, then (past «Анкета» and «Меню» in the header row)
    // the pages; never a page before the switches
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
    // the new page scrolls (Lenis is back) and its own header link is marked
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
    // at once: the very next frame already shows it in place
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
