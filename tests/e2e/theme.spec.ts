/* «День / Ніч»: the night theme and its switch.
   - The switch in the header toggles the theme, keeps it across a reload and a page change, works from the keyboard
     and shows its focus; the stored choice wins over the system's.
   - Without a choice the first visit follows prefers-color-scheme, also when the system changes while the page is open.
   - No flash: the head script sets html[data-theme] before the first paint, with no help from the bundles
     (they are blocked here), and the switch shows the right button from the first paint too.
   - The switch fades the page over with a view transition, and never with reduced motion.
   - The CV prints on white whatever the theme.
   - axe, WCAG 2.1 A/AA, on every route in both languages in the night theme: no serious or critical violation
     (the light theme has its own scans in a11y-motion-layout.spec.ts). Both projects: 1440 and 390 px.
   Every test also fails on console errors, hydration warnings included (the `page` fixture). */
import { test, expect, sel, showPrefs, visit, waitForIdle, allowConsole, LOCALES, type Locale } from './support/fixtures';
import { ROUTES, open, seriousViolations, minorViolations } from './support/a11y-motion-layout.helpers';
import { storeTheme, themeState, rgb, THEME_COLOR } from './support/theme.helpers';

test.describe.configure({ timeout: 90_000 });

const DAY = { attr: 'light', meta: THEME_COLOR.light, paper: rgb('#EEEAE1') };
const NIGHT = { attr: 'dark', meta: THEME_COLOR.dark, paper: rgb('#13120F') };

test.describe('theme switch', () => {
  test.use({ colorScheme: 'light' });

  test('toggles the night theme, keeps it across a reload and a page change, and back', async ({ page }) => {
    await visit(page, 'uk', '/');
    await showPrefs(page); // on a phone the switch waits in the menu
    await expect(sel.themeButton(page, 'light', true), '«День» is pressed on a light system').toBeVisible();
    expect(await themeState(page)).toMatchObject({ ...DAY, stored: null });

    await sel.themeButton(page, 'dark').click();
    await expect(sel.themeButton(page, 'dark', true)).toBeVisible();
    await expect.poll(() => themeState(page), { message: 'the page is reprinted on black stock' })
      .toMatchObject({ ...NIGHT, stored: 'dark' });

    await page.reload();
    await showPrefs(page);
    await expect(sel.themeButton(page, 'dark', true), 'after a reload').toBeVisible();
    expect(await themeState(page)).toMatchObject(NIGHT);

    await page.keyboard.press('Escape'); // an open menu closes: the footer is reachable again
    await page.getByRole('contentinfo').getByRole('link', { name: 'Роботи', exact: true }).click();
    await expect(page).toHaveURL(/\/works$/);
    await showPrefs(page);
    await expect(sel.themeButton(page, 'dark', true), 'on the next page').toBeVisible();
    expect(await themeState(page)).toMatchObject(NIGHT);

    await sel.themeButton(page, 'light').click();
    await expect.poll(() => themeState(page)).toMatchObject({ ...DAY, stored: 'light' });
    await page.reload();
    await showPrefs(page);
    await expect(sel.themeButton(page, 'light', true)).toBeVisible();
    expect(await themeState(page)).toMatchObject(DAY);
  });

  test('works from the keyboard and shows where the focus is', async ({ page }) => {
    await visit(page, 'en', '/');
    await showPrefs(page);
    const night = sel.themeButton(page, 'dark');
    await night.focus();
    await page.keyboard.press('Enter');
    await expect(sel.themeButton(page, 'dark', true)).toBeVisible();
    await expect.poll(() => themeState(page)).toMatchObject(NIGHT);
    // the focus mark: a solid outline in the theme's focus colour (lime on black stock)
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(night).toBeFocused();
    const ring = await night.evaluate(el => { const s = getComputedStyle(el); return { style: s.outlineStyle, width: s.outlineWidth, color: s.outlineColor }; });
    expect(ring).toEqual({ style: 'solid', width: '3px', color: rgb('#CBF02E') }); // the night lime
    await page.keyboard.press('Shift+Tab');
    await expect(sel.themeButton(page, 'light')).toBeFocused();
    await page.keyboard.press('Space');
    await expect.poll(() => themeState(page)).toMatchObject(DAY);
  });

  // УКР/ENG remounts the [locale] layout, and React re-takes <html> with its own props only: html[data-theme] and
  // html.memes-off from the head scripts must come back before that layout's first paint
  test('the language switch keeps the night theme and the cats off, from its first frame', async ({ page }) => {
    await storeTheme(page, 'dark');
    await page.addInitScript(() => { try { localStorage.setItem('memes', 'off'); } catch { /* blocked */ } });
    await visit(page, 'uk', '/about');
    await waitForIdle(page);
    expect(await themeState(page)).toMatchObject(NIGHT);
    // every frame from the click on: what the root element carries
    await page.evaluate(() => {
      const w = window as unknown as { __frames: string[] };
      w.__frames = [];
      const tick = () => { const d = document.documentElement; w.__frames.push(`${d.dataset.theme}|${d.classList.contains('memes-off')}`); requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    await page.locator('.lang a[hreflang="en"]').evaluate((a: HTMLElement) => a.click());
    await expect(page).toHaveURL(/\/en\/about$/);
    await waitForIdle(page);
    expect(await themeState(page), 'still on black stock in English').toMatchObject(NIGHT);
    const frames = await page.evaluate(() => (window as unknown as { __frames: string[] }).__frames);
    expect(frames.filter(f => f !== 'dark|true'), 'no frame lost the theme or the cats setting').toEqual([]);
    await showPrefs(page);
    await expect(sel.themeButton(page, 'dark', true), '«Night» stays pressed').toBeVisible();
  });

  test('a stored choice wins over the system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await storeTheme(page, 'light');
    await visit(page, 'uk', '/about');
    await showPrefs(page);
    await expect(sel.themeButton(page, 'light', true)).toBeVisible();
    expect(await themeState(page)).toMatchObject(DAY);
  });
});

test.describe('first visit follows the system', () => {
  test.use({ colorScheme: 'dark' });

  test('a dark system gets the night theme, nothing is stored, and the page follows the system as it changes', async ({ page }) => {
    await visit(page, 'uk', '/');
    await showPrefs(page);
    await expect(sel.themeButton(page, 'dark', true)).toBeVisible();
    expect(await themeState(page)).toMatchObject({ ...NIGHT, stored: null });

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(sel.themeButton(page, 'light', true), 'the system turned light').toBeVisible();
    expect(await themeState(page)).toMatchObject({ ...DAY, stored: null });
  });
});

test.describe('no flash of the wrong theme', () => {
  test('the head script sets the theme before the first paint, without the bundles', async ({ page }) => {
    await storeTheme(page, 'dark');
    // no JavaScript bundle runs: whatever the page shows comes from the HTML and its inline scripts
    await page.route(/\/_next\/static\/.*\.js(\?|$)/, route => route.abort());
    allowConsole(page, /Failed to load resource|ChunkLoadError|Loading chunk|net::ERR_FAILED/);
    await visit(page, 'uk', '/');
    expect(await themeState(page)).toMatchObject(NIGHT);
    // (on a phone the switch waits in the closed menu: hidden, but already right)
    await expect(sel.themeButton(page, 'dark', true, { includeHidden: true }), 'the switch shows «Ніч» before hydration').toBeAttached();
    await expect(sel.themeButton(page, 'light', false, { includeHidden: true })).toBeAttached();
  });

  test('the server HTML carries the boot script in <head>, ahead of the body', async ({ request }) => {
    const html = await (await request.get('/')).text();
    const head = html.slice(0, html.indexOf('<body'));
    expect(head, 'the theme boot script').toContain("setAttribute('data-theme',t)");
    expect(head, 'it reads the stored choice').toContain("localStorage.getItem('theme')");
  });
});

test.describe('view transition', () => {
  /** Counts document.startViewTransition() calls from the first script on. */
  const countTransitions = (page: import('@playwright/test').Page) => page.addInitScript(() => {
    const w = window as Window & { __vt?: number };
    w.__vt = 0;
    const real = document.startViewTransition?.bind(document);
    if (real) document.startViewTransition = ((cb: ViewTransitionUpdateCallback) => { w.__vt!++; return real(cb); }) as typeof document.startViewTransition;
  });
  const transitions = (page: import('@playwright/test').Page) => page.evaluate(() => (window as Window & { __vt?: number }).__vt);

  test('the switch fades the page over once', async ({ page }) => {
    await countTransitions(page);
    await visit(page, 'uk', '/works');
    await showPrefs(page);
    await sel.themeButton(page, 'dark').click();
    await expect.poll(() => themeState(page)).toMatchObject(NIGHT);
    expect(await transitions(page)).toBe(1);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('switches at once, no transition', async ({ page }) => {
      await countTransitions(page);
      await visit(page, 'uk', '/works');
      await showPrefs(page);
      await sel.themeButton(page, 'dark').click();
      await expect.poll(() => themeState(page)).toMatchObject(NIGHT);
      expect(await transitions(page)).toBe(0);
    });
  });
});

test('the CV prints in the day palette in the night theme', async ({ page }) => {
  await storeTheme(page, 'dark');
  await visit(page, 'uk', '/cv');
  expect(await themeState(page)).toMatchObject(NIGHT);
  await page.emulateMedia({ media: 'print' });
  const print = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    return { ink: root.getPropertyValue('--ink').trim().toLowerCase(), paper: root.getPropertyValue('--paper').trim().toLowerCase(), body: getComputedStyle(document.body).backgroundColor };
  });
  expect(print).toEqual({ ink: '#000', paper: '#eeeae1', body: 'rgb(255, 255, 255)' });
});

/* ---------- axe in the night theme ---------- */

test.describe('axe, WCAG 2.1 A/AA, night theme', () => {
  // axe judges the final state: with reduced motion everything is in place at once
  test.use({ reducedMotion: 'reduce' });

  for (const locale of LOCALES as readonly Locale[]) {
    for (const route of ROUTES) {
      test(`${route} (${locale}): no serious or critical violations`, async ({ page, makeAxeBuilder }) => {
        await storeTheme(page, 'dark');
        await open(page, locale, route);
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        await waitForIdle(page);
        const results = await makeAxeBuilder().analyze();
        const minor = minorViolations(results);
        if (minor.length) test.info().annotations.push({ type: 'axe moderate/minor', description: minor.join('; ') });
        expect(seriousViolations(results, { locale, route })).toEqual([]);
      });
    }
  }
});
