/* Focus, names and the things that must never cover content (docs/audit/a11y.md, docs/audit/ux.md, fixed 2026-11-21).
   - The home book (1440: pinned, pages turn on scroll): Tab follows the pages as they are read, p1 to the end page,
     each stop on screen and not under a sheet; the pages a sheet covers are inert; Shift+Tab walks back the same way.
     With reduced motion the book opens on the focused page without motion.
   - A focused element is never under the sticky header (WCAG 2.4.11): Shift+Tab up /lab and /contact.
   - The toasts' live region is in the page before the first toast, and the toast lands in that same region (4.1.3).
   - Names: each «Копіювати» says what it copies; the lab h1 is one word; the cats switch keeps its name and says its
     state with aria-pressed; the footer's pages are a navigation landmark and its contacts are links; /works has no
     h1 → h3 jump.
   - The rolling balls: none on phones; on wide screens they roll off while a form, a button, a price tag or the
     footer is at the bottom edge.
   - The hero sticker never lies on the hint, the print caption never on the photo (390); the 404 buttons are on the
     first screen of a phone; copy buttons, the brief's options and the CV contacts are 44 px to tap on a phone.
   Every test also fails on console errors and uncaught page errors (the `page` fixture). */
import type { Locator, Page } from '@playwright/test';
import { projectsFor } from '@/content/projects';
import { test, expect, LOCALES, MESSAGES, visit, waitForIdle } from './support/fixtures';

test.describe.configure({ timeout: 120_000 });

type Rect = { left: number; top: number; right: number; bottom: number };
const overlaps = (a: Rect, b: Rect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const rectOf = (l: Locator) => l.evaluate(el => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; });

/** The focused element: its text, whether it is in the book, and whether it is really on screen (not under a sheet or the header). */
const focusNow = (page: Page) => page.evaluate(() => {
  const a = document.activeElement as HTMLElement;
  const r = a.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { text: (a.textContent ?? '').trim(), inBook: !!a.closest('#book'), seen: !!hit && (hit === a || a.contains(hit)) };
});
/** How many pages of the book can take the focus now (the rest are inert). */
const livePages = (page: Page) => page.locator('#book .pg').evaluateAll(ps => ps.filter(p => !(p as HTMLElement).inert).length);

/* ---------- the book ---------- */

for (const motion of ['no-preference', 'reduce'] as const) test.describe(`the home book with the keyboard (motion: ${motion})`, () => {
  test.use({ reducedMotion: motion });
  test.beforeEach(({ isMobile }) => { test.skip(isMobile, 'the book turns on wide screens; on a phone its pages are a plain stack'); });

  for (const locale of LOCALES) test(`Tab reads the pages in order, each on screen, and Shift+Tab walks back (${locale})`, async ({ page }) => {
    const t = MESSAGES[locale].home;
    const expected = [...projectsFor(locale).slice(0, 9).map(p => p.title), t.fillForm];
    await visit(page, locale, '/');
    await waitForIdle(page);
    // the book is set up: the pages under the sheets are inert
    await expect.poll(() => livePages(page), { message: 'covered pages are inert' }).toBeLessThan(5);
    await page.locator('#book a').first().focus();

    const read: string[] = [];
    for (let i = 0; i < expected.length + 1; i++) {
      await expect.poll(async () => (await focusNow(page)).seen, { message: `stop ${i + 1} is on screen, not under a sheet` }).toBe(true);
      const now = await focusNow(page);
      if (!now.inBook) break;
      read.push(now.text);
      expect(await livePages(page), 'only the open spread and its neighbours take the focus').toBeLessThanOrEqual(4);
      await page.keyboard.press('Tab');
    }
    expect(read, 'the book in reading order, the end page last').toEqual(expected);
    expect((await focusNow(page)).text, 'then out of the book').toBe(t.allWorks);

    for (const back of [...expected].reverse().slice(0, 4)) {
      await page.keyboard.press('Shift+Tab');
      await expect.poll(async () => (await focusNow(page)).seen, { message: `back to «${back}», on screen` }).toBe(true);
      expect((await focusNow(page)).text).toBe(back);
    }
  });
});

/* ---------- the sticky header ---------- */

test.describe('a focused element is never under the sticky header (WCAG 2.4.11)', () => {
  for (const route of ['/lab', '/contact']) test(`Shift+Tab up ${route}`, async ({ page }) => {
    await visit(page, 'uk', route);
    await waitForIdle(page);
    await page.locator('footer a').last().focus();
    let checked = 0;
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Shift+Tab');
      const stop = await page.evaluate(() => {
        const a = document.activeElement as HTMLElement, head = document.getElementById('top')!;
        const r = a.getBoundingClientRect(), h = head.getBoundingClientRect();
        return { inHeader: !!a.closest('#top, .skip'), main: !!a.closest('main'), size: r.width * r.height, top: r.top, bottom: r.bottom, headerBottom: h.bottom, name: (a.getAttribute('aria-label') ?? a.textContent ?? '').trim().slice(0, 40) };
      });
      if (stop.inHeader) break;
      if (!stop.main || !stop.size) continue;
      expect(stop.bottom, `«${stop.name}» is not under the header`).toBeGreaterThan(stop.headerBottom);
      expect(stop.top, `«${stop.name}» starts below the header`).toBeGreaterThanOrEqual(stop.headerBottom - 1);
      checked++;
    }
    expect(checked, 'stops checked').toBeGreaterThan(5);
  });
});

/* ---------- live region, names, landmarks, headings ---------- */

test.describe('screen readers', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('the toasts\' live region is there before the first toast, and the toast is announced from it', async ({ page }) => {
    await visit(page, 'uk', '/contact');
    await waitForIdle(page);
    const box = page.locator('#toastbox');
    await expect(box, 'the region is in the page from the start').toHaveAttribute('role', 'status');
    await expect(box).toHaveAttribute('aria-live', 'polite');
    await expect(box).toBeEmpty();
    await box.evaluate(el => { (el as HTMLElement & { __first?: boolean }).__first = true; });
    await page.getByRole('main').getByRole('button', { name: new RegExp(`^${MESSAGES.uk.common.copy} `) }).first().click();
    await expect(box).toContainText(MESSAGES.uk.common.copyOk);
    expect(await box.evaluate(el => !!(el as HTMLElement & { __first?: boolean }).__first), 'the same region, not a new one').toBe(true);
  });

  for (const locale of LOCALES) test(`names and landmarks (${locale})`, async ({ page }) => {
    const m = MESSAGES[locale];
    await visit(page, locale, '/contact');
    await waitForIdle(page);
    // every copy button says what it copies
    const copies = page.getByRole('main').getByRole('button', { name: new RegExp(`^${m.common.copy} `) });
    await expect(copies).toHaveCount(4);
    const names = await copies.evaluateAll(bs => bs.map(b => b.getAttribute('aria-labelledby')!.split(' ').map(id => document.getElementById(id)!.textContent!.trim()).join(' ')));
    expect(new Set(names).size, `distinct names: ${names.join(' | ')}`).toBe(4);
    // the cats switch: one name, the state in aria-pressed
    const cats = page.getByRole('contentinfo').getByRole('button', { name: m.common.memesName, exact: true });
    await expect(cats).toHaveAttribute('aria-pressed', 'true');
    await cats.click();
    await expect(page.getByRole('contentinfo').getByRole('button', { name: m.common.memesName, exact: true })).toHaveAttribute('aria-pressed', 'false');
    // the footer: pages in a navigation landmark, contacts as links
    const footNav = page.getByRole('contentinfo').getByRole('navigation', { name: m.common.footNav });
    await expect(footNav).toBeVisible();
    await expect(footNav.getByRole('link').first()).toBeVisible();
    const mail = page.getByRole('contentinfo').locator('a[href^="mailto:"]');
    await expect(mail).toHaveCount(1);
    expect(await page.getByRole('contentinfo').locator('.ct a').count(), 'every contact is a link').toBeGreaterThanOrEqual(4);

    // the lab heading is one word
    await visit(page, locale, '/lab');
    await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(m.lab.hA + m.lab.hBLabel);

    // /works: no level is skipped
    await visit(page, locale, '/works');
    const levels = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll(hs => hs.map(h => +h.tagName[1]));
    levels.forEach((l, i) => { if (i) expect(l - levels[i - 1], `heading ${i + 1} (h${l}) after h${levels[i - 1]}`).toBeLessThanOrEqual(1); });
  });
});

/* ---------- the rolling balls ---------- */

test.describe('the rolling balls never cover content', () => {
  test('phones have none', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones');
    await visit(page, 'uk', '/');
    await waitForIdle(page);
    for (const ball of await page.locator('.rolls .roll').all()) await expect(ball).toBeHidden();
  });

  for (const target of ['form.anketa', '.rack .ptag', 'footer', 'main .btn']) test(`wide screens: they roll off while ${target} is at the bottom edge`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'wide screens');
    await visit(page, 'uk', '/');
    await waitForIdle(page);
    const rolls = page.locator('.rolls');
    // over plain text (the about section at the bottom edge) they stay
    await page.locator('#about, .about').first().evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight / 3, behavior: 'instant' }));
    await expect(rolls).not.toHaveClass(/\baway\b/);
    // the target in the middle of the screen first: whatever drops in (the price tags) lands where it belongs
    await page.locator(target).first().evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(2_000);
    // the target's top 60 px above the bottom edge (again if a pin set up meanwhile has moved it)
    await expect(async () => {
      await page.locator(target).first().evaluate(el => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight + 60, behavior: 'instant' }));
      await expect(rolls).toHaveClass(/\baway\b/, { timeout: 1_500 });
    }).toPass({ timeout: 15_000 });
    const targetBox = await rectOf(page.locator(target).first());
    await expect.poll(async () => {
      const balls = await page.locator('.rolls .roll').evaluateAll(bs => bs.map(b => { const r = b.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, o: +getComputedStyle(b.parentElement!).opacity }; }));
      return balls.some(b => b.o > 0.05 && overlaps(b, targetBox));
    }, { message: 'no ball lies on it' }).toBe(false);
  });
});

/* ---------- overlaps and tap targets ---------- */

test.describe('nothing lies on the text', () => {
  for (const locale of LOCALES) test(`the hero sticker never lies on the hint or the lead (${locale})`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'the sticker is shown on wide screens');
    for (const width of [1440, 1100, 960]) {
      await page.setViewportSize({ width, height: 900 });
      await visit(page, locale, '/');
      await waitForIdle(page);
      const tag = page.locator('.stickers .tag');
      await expect(tag).toBeVisible();
      await page.waitForTimeout(2000); // its drop-in (scale and spin) is over: it rests on its tilt
      const s = await rectOf(tag);
      expect(overlaps(s, await rectOf(page.locator('.hero .hint'))), `${width}: sticker on the hint`).toBe(false);
      expect(overlaps(s, await rectOf(page.locator('.hero .sub p'))), `${width}: sticker on the lead`).toBe(false);
    }
  });

  test('390: the hero print caption stays under the photo', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones');
    await visit(page, 'uk', '/');
    await waitForIdle(page);
    // in the print's own layout (its tilt and its pasted-in entrance are transforms): the caption starts below the photo
    const gap = await page.locator('.hero .side .taped').evaluate(t => {
      const cap = t.querySelector<HTMLElement>('.cap')!, img = t.querySelector<HTMLElement>('img')!;
      return cap.offsetTop - (img.offsetTop + img.offsetHeight);
    });
    expect(gap, 'px between the photo and its caption').toBeGreaterThanOrEqual(0);
  });

  test('390: the 404 buttons are on the first screen', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'phones');
    await visit(page, 'uk', '/oops', { status: 404 });
    await waitForIdle(page);
    const vh = page.viewportSize()!.height;
    for (const b of await page.locator('.e404 .row .btn').all()) expect((await rectOf(b)).bottom).toBeLessThanOrEqual(vh);
  });

  for (const [route, targets] of [['/contact', ['.chan button', '.anketa .ck', '.anketa .radios label']], ['/cv', ['.cvtop .v a']]] as const) {
    test(`390: ${route} targets are 44 px to tap`, async ({ page, isMobile }) => {
      test.skip(!isMobile, 'phones');
      await visit(page, 'uk', route);
      await waitForIdle(page);
      for (const s of targets) {
        const sizes = await page.locator(s).evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }));
        expect(sizes.length, `${s} on the page`).toBeGreaterThan(0);
        for (const [w, h] of sizes) { expect(h, `${s} height`).toBeGreaterThanOrEqual(44); expect(w, `${s} width`).toBeGreaterThanOrEqual(44); }
      }
    });
  }
});

