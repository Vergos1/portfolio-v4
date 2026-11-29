/* The case page as a template that takes any amount of material (prototype case.html?media=N&text=short|long).
   The templates are one real case (Тесьма) with 0…6 pictures and short or long text, served by the e2e-only route
   /test-fixtures/case/<id> (src/content/case-fixtures.ts; it answers only with CASE_FIXTURES=1, which
   playwright.config.ts gives the server). They are drawn by the same CaseView as /works/<slug>, so a template that
   holds here holds for any project with that much material.
   - every template at 320, 390, 768, 1440 and 2560: no horizontal scroll, the prints do not overlap one another or run
     off the sheet, the cover (or the typographic poster without pictures) sits beside the facts without touching them,
     the right number of prints, sections and results;
   - each print asks for an image about as wide as it is drawn, the viewer for the full picture at quality 90;
   - the viewer: opens from a print with the keyboard, focus moves in and back, ← → go round, Esc closes, the page
     under it does not move, a swipe turns the picture on touch, one picture has no arrows, no print-in with reduced
     motion;
   - axe: no serious or critical violation, day and night, the viewer closed and open. */
import type { Locator, Page } from '@playwright/test';
import { caseFixture } from '@/content/case-fixtures';
import { IMG_Q_SHOT } from '@/constants';
import { test, expect, MESSAGES, visit, waitForIdle } from './support/fixtures';
import { storeTheme } from './support/theme.helpers';

test.describe.configure({ timeout: 120_000 });

const T = MESSAGES.uk.case;
const route = (id: string) => `/test-fixtures/case/${id}`;
/** Templates checked for layout: every count of pictures, short and long text. */
const LAYOUT_IDS = ['m0-short', 'm1', 'm2', 'm3-long', 'm4-long', 'm5', 'm6-short'];
const WIDTHS = [320, 390, 768, 1440, 2560];

type Box = { x: number; y: number; w: number; h: number };
const boxes = (l: Locator) => l.evaluateAll(els => els.map(el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; }));
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/** The `w` an optimised image was asked for (next/image: /_next/image?url=…&w=…&q=…). */
const askedFor = (img: Locator) => img.evaluate((el: HTMLImageElement) => {
  const u = new URL(el.currentSrc, location.href);
  return { w: Number(u.searchParams.get('w')), q: Number(u.searchParams.get('q')), drawn: el.getBoundingClientRect().width, dpr: devicePixelRatio };
});

test.describe('templates: layout at every width', () => {
  test.skip(({ isMobile }) => isMobile, 'the widths are set by the test: one pass is enough');
  test.use({ reducedMotion: 'reduce' }); // geometry of the final state, no entrance offsets

  for (const id of LAYOUT_IDS) {
    test(`${id}: nothing overlaps or runs off, the counts match the material`, async ({ page }) => {
      const f = caseFixture('uk', id)!;
      const prints = f.p.shots.length + (f.p.film ? 1 : 0);
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        await visit(page, 'uk', route(id));
        const at = `${id} at ${width}px`;
        expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${at}: horizontal scroll`).toBeLessThanOrEqual(0);

        // the cover print, or the typographic poster with its main result when there is no picture at all
        const front = page.locator('#cprint');
        if (f.p.cover) await expect(front, at).not.toHaveClass(/poster/);
        else await expect(front.getByText(f.p.result.big, { exact: true }), `${at}: the poster`).toBeVisible();
        const [cover] = await boxes(page.locator('.cfront .ccover'));
        const [facts] = await boxes(page.locator('.cfront .facts'));
        expect(overlap(cover, facts), `${at}: the cover and the facts`).toBe(0);
        const [print] = await boxes(front);
        expect(print.x >= cover.x - 1 && print.x + print.w <= cover.x + cover.w + 1, `${at}: the cover print inside its column`).toBe(true);

        // the collage: as many prints as the material, none on top of another, none off the sheet
        const sheet = page.locator('.proofs');
        await expect(page.locator('.proofs .tile'), at).toHaveCount(prints);
        await expect(page.getByRole('region', { name: new RegExp(`^${T.sA}\\s+${T.sB}$`, 'i') }), at).toHaveCount(prints ? 1 : 0);
        if (prints) {
          const [s] = await boxes(sheet);
          const tiles = await boxes(page.locator('.proofs .tile'));
          for (const [k, a] of tiles.entries()) {
            expect(a.x >= s.x && a.x + a.w <= s.x + s.w + 1, `${at}: print ${k + 1} inside the sheet`).toBe(true);
            for (const b of tiles.slice(k + 1)) expect(overlap(a, b), `${at}: prints overlap`).toBeLessThan(16);
          }
        }

        // the reading spine runs as long as the text: every point, one result or two
        await expect(page.locator('#cdid li'), at).toHaveCount(f.p.did.length);
        await expect(page.locator('#cres .gv'), at).toHaveCount(f.p.result2 ? 5 : 4);
        await expect(page.locator('main blockquote'), at).toHaveCount(f.p.quote ? 1 : 0);
        // section numbers follow the sections that are there
        await expect(page.locator('main .sh .no'), at).toHaveText(['01', '02', '03', ...(prints ? ['04'] : [])]);
      }
    });
  }
});

test.describe('pictures ask for the size they are drawn at', () => {
  test('the prints ask for about their drawn width, the viewer for the full picture at quality 90', async ({ page }) => {
    await visit(page, 'uk', route('m6'));
    await waitForIdle(page);
    for (const img of await page.locator('.proofs .tile img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect(img).toHaveJSProperty('complete', true);
      const a = await askedFor(img);
      // the next width in the srcset above what is needed, never one far above it
      expect(a.w, `a print drawn ${Math.round(a.drawn)} px wide at ×${a.dpr}`).toBeLessThanOrEqual(Math.max(640, a.drawn * a.dpr * 1.8));
    }
    await page.locator('.proofs .tile').nth(1).getByRole('button').click();
    const big = page.locator('dialog.viewer[open] .vw-media img');
    await expect(big).toHaveJSProperty('complete', true);
    const v = await askedFor(big);
    expect(v.q, 'the viewer quality').toBe(IMG_Q_SHOT);
    expect(v.w, 'the viewer asks for at least what it draws').toBeGreaterThanOrEqual(Math.min(1600, v.drawn * v.dpr));
  });
});

/** The print button that opens picture `k` of the collage. */
const printButton = (page: Page, k: number) => page.locator('.proofs .tile').nth(k).getByRole('button');
const dialog = (page: Page) => page.getByRole('dialog');
const caption = (page: Page) => page.locator('dialog.viewer .vw-cap');
const mainBox = (page: Page) => page.locator('main').evaluate(el => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.width), Math.round(scrollY)]; });

test.describe('the viewer', () => {
  test('keyboard: opens from a print, focus in and back, arrows go round, Esc closes, the page stays put', async ({ page }) => {
    const f = caseFixture('uk', 'm4')!; // cover, film, two screens
    await visit(page, 'uk', route('m4'));
    await waitForIdle(page);
    const open = printButton(page, 1); // the first screen (the film is print 0)
    await open.scrollIntoViewIfNeeded();
    const before = await mainBox(page);
    await open.focus();
    await page.keyboard.press('Enter');

    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole('button', { name: T.vClose })).toBeFocused();
    await expect(page.locator('html')).toHaveClass(/modal-open/);
    expect(await mainBox(page), 'the page under the viewer').toEqual(before);
    const cap = (k: number) => `${f.p.title}: ${T.capShot.replace('{n}', String(k)).replace('{m}', String(f.p.shots.length))}`;
    await expect(caption(page)).toHaveText(cap(1));
    await expect(dialog(page)).toHaveAccessibleName(cap(1));
    await expect(dialog(page).locator('.vw-no')).toHaveText(`3 ${T.vOf} 4`);

    await page.keyboard.press('ArrowRight');
    await expect(caption(page)).toHaveText(cap(2));
    await page.keyboard.press('ArrowRight'); // round the end, to the cover
    await expect(caption(page)).toHaveText(`${f.p.title}: ${T.capCover}`);
    await page.keyboard.press('ArrowLeft');
    await expect(caption(page)).toHaveText(cap(2));
    await dialog(page).getByRole('button', { name: T.vPrev, exact: true }).click();
    await expect(caption(page)).toHaveText(cap(1));

    // Tab never reaches the page under the viewer (past the last control a modal dialog lets it out to the browser's
    // own controls, where the page sees the body as focused, and back in)
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body || !!a.closest('dialog'); }), 'focus in the viewer').toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    await expect(open).toBeFocused();
    await expect(page.locator('html')).not.toHaveClass(/modal-open/);
    expect(await mainBox(page), 'the page after the viewer').toEqual(before);
  });

  test('one picture: no arrows, the arrow keys change nothing, «Закрити» closes', async ({ page }) => {
    await visit(page, 'uk', route('m1'));
    await waitForIdle(page);
    await page.locator('#cprint').getByRole('button', { name: T.openCover }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole('button', { name: T.vNext })).toHaveCount(0); // hidden
    const text = await caption(page).textContent();
    await page.keyboard.press('ArrowRight');
    await expect(caption(page)).toHaveText(text!);
    await dialog(page).getByRole('button', { name: T.vClose }).click();
    await expect(dialog(page)).toHaveCount(0);
  });

  test('touch: a swipe turns the picture', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'a swipe belongs to a touch screen');
    const f = caseFixture('uk', 'm3')!;
    await visit(page, 'uk', route('m3'));
    await waitForIdle(page);
    await printButton(page, 0).tap();
    await expect(caption(page)).toHaveText(`${f.p.title}: ${T.capShot.replace('{n}', '1').replace('{m}', '2')}`);
    const swipe = (dx: number) => page.locator('dialog.viewer .vw-stage').evaluate((el, d) => {
      const r = el.getBoundingClientRect(), y = r.top + r.height / 2, x = r.left + r.width / 2;
      const ev = (type: string, cx: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: cx, clientY: y }));
      ev('pointerdown', x); ev('pointerup', x + d);
    }, dx);
    await swipe(-120);
    await expect(caption(page)).toHaveText(`${f.p.title}: ${T.capShot.replace('{n}', '2').replace('{m}', '2')}`);
    await swipe(120);
    await expect(caption(page)).toHaveText(`${f.p.title}: ${T.capShot.replace('{n}', '1').replace('{m}', '2')}`);
    await swipe(20); // too short: nothing
    await expect(caption(page)).toHaveText(`${f.p.title}: ${T.capShot.replace('{n}', '1').replace('{m}', '2')}`);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the print is on the table at once, no slide', async ({ page }) => {
      await visit(page, 'uk', route('m3'));
      await waitForIdle(page);
      await printButton(page, 0).click();
      const print = page.locator('dialog.viewer .vw-print');
      expect(await print.evaluate(el => [getComputedStyle(el).opacity, (el as HTMLElement).style.transform])).toEqual(['1', '']);
      await page.keyboard.press('ArrowRight');
      expect(await page.locator('dialog.viewer .vw-hold > *').evaluate(el => (el as HTMLElement).style.transform)).toBe('');
    });
  });
});

/* ---------- closing: the print drops away and the table fades, every way out ---------- */

/** Records the dialog's opacity on every frame from now on; the result says whether it passed through in-between values. */
const recordClose = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __closeOps: number[] };
  w.__closeOps = [];
  const tick = () => {
    const d = document.querySelector<HTMLDialogElement>('dialog.viewer')!;
    w.__closeOps.push(d.open ? Number(getComputedStyle(d).opacity) : -1);
    if (d.open && w.__closeOps.length < 600) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
});
const closeFrames = (page: Page) => page.evaluate(() => (window as unknown as { __closeOps: number[] }).__closeOps);

test.describe('the viewer closes like it opens', () => {
  const ways: [string, (page: Page) => Promise<void>][] = [
    ['«Закрити»', page => dialog(page).getByRole('button', { name: T.vClose }).click()],
    ['Esc', page => page.keyboard.press('Escape')],
    ['a press on the table', page => page.locator('dialog.viewer .vw-stage').click({ position: { x: 4, y: 4 } })],
  ];
  for (const [name, closeBy] of ways) {
    test(`${name}: the print leaves and the table fades, then focus is back on the print`, async ({ page }) => {
      await visit(page, 'uk', route('m3'));
      await waitForIdle(page);
      const open = printButton(page, 0);
      await open.click();
      await expect(dialog(page)).toBeVisible();
      // the print has landed: the close starts from a still table
      await expect.poll(() => page.locator('dialog.viewer .vw-print').evaluate(el => getComputedStyle(el).opacity)).toBe('1');
      await recordClose(page);
      await closeBy(page);
      await expect(dialog(page)).toHaveCount(0);
      const frames = await closeFrames(page);
      expect(frames.filter(o => o > 0.02 && o < 0.98).length, `in-between frames of the fade: ${frames.join(' ')}`).toBeGreaterThan(2);
      await expect(open).toBeFocused();
      await expect(page.locator('html')).not.toHaveClass(/modal-open/);
    });
  }

  test('a second close request meanwhile changes nothing; the dialog is not left half-faded', async ({ page }) => {
    await visit(page, 'uk', route('m3'));
    await waitForIdle(page);
    await printButton(page, 0).click();
    await expect.poll(() => page.locator('dialog.viewer .vw-print').evaluate(el => getComputedStyle(el).opacity)).toBe('1');
    await dialog(page).getByRole('button', { name: T.vClose }).click();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toHaveCount(0);
    // open again: a full, opaque table
    await printButton(page, 1).click();
    await expect(dialog(page)).toBeVisible();
    await expect.poll(() => page.locator('dialog.viewer').evaluate(el => getComputedStyle(el).opacity)).toBe('1');
    await expect.poll(() => page.locator('dialog.viewer .vw-print').evaluate(el => getComputedStyle(el).opacity)).toBe('1');
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('it closes at once', async ({ page }) => {
      await visit(page, 'uk', route('m3'));
      await waitForIdle(page);
      const open = printButton(page, 0);
      await open.click();
      await expect(dialog(page)).toBeVisible();
      await dialog(page).getByRole('button', { name: T.vClose }).click();
      expect(await page.evaluate(() => document.querySelector<HTMLDialogElement>('dialog.viewer')!.open), 'open right after the press').toBe(false);
      await expect(open).toBeFocused();
    });
  });
});

/* ---------- the film's player ---------- */

/** WCAG contrast of two rgb() colours. */
const contrast = (a: string, b: string) => {
  const lum = (c: string) => {
    const [r, g, bl] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test.describe('the film player', () => {
  const T2 = T;
  /** Opens the film (print 0 of the template with a film) and waits until it plays. */
  const openFilm = async (page: Page) => {
    await visit(page, 'uk', route('m4'));
    await waitForIdle(page);
    await printButton(page, 0).click();
    const v = page.locator('dialog.viewer video');
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => !el.paused && el.currentTime > 0.2), { timeout: 30_000 }).toBe(true);
    return v;
  };
  const strip = (page: Page) => page.locator('dialog.viewer .vw-strip');

  test('no browser controls; the button and the picture play and pause it, the name follows', async ({ page }) => {
    const v = await openFilm(page);
    await expect(v).toHaveJSProperty('controls', false);
    const play = strip(page).getByRole('button', { name: T2.fPause, exact: true });
    await play.click();
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
    await expect(strip(page).getByRole('button', { name: T2.fPlay, exact: true })).toBeVisible();
    await v.click();
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.paused)).toBe(false);
    await expect(strip(page).getByRole('button', { name: T2.fPause, exact: true })).toBeVisible();
    await expect(strip(page).getByRole('button', { name: T2.fMute })).toHaveCount(0); // the Ionov film has no sound track
  });

  test('keyboard: Tab reaches every control, Space toggles, ← → on the seek bar seek 5 s and leave the picture', async ({ page }) => {
    const v = await openFilm(page);
    const play = strip(page).locator('.vw-play'), seek = strip(page).getByRole('slider', { name: T2.fSeek }), full = strip(page).getByRole('button', { name: T2.fFull });
    await play.focus();
    await page.keyboard.press('Tab');
    await expect(seek).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(full).toBeFocused();
    await seek.focus();
    await page.keyboard.press('Space');
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
    const caption = await page.locator('dialog.viewer .vw-cap').textContent();
    const t0 = await v.evaluate((el: HTMLVideoElement) => el.currentTime);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(t0 + 4.5);
    await expect(page.locator('dialog.viewer .vw-cap'), 'the picture stays').toHaveText(caption!);
    await expect(seek).toHaveAttribute('aria-valuetext', /^0:0[5-9] з \d+:\d\d$/);
    await expect(strip(page).locator('.vw-time')).toHaveText(/^0:0[5-9] \/ \d+:\d\d$/);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeLessThan(t0 + 1);
    await page.keyboard.press('Space');
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.paused)).toBe(false);
  });

  test('dragging the seek bar seeks; the end turns play into «Ще раз», which starts it again', async ({ page }) => {
    const v = await openFilm(page);
    const seek = strip(page).getByRole('slider', { name: T2.fSeek });
    const d = await v.evaluate((el: HTMLVideoElement) => el.duration);
    await seek.fill(String(Math.floor(d / 2)));
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(d / 2 - 2);
    await v.evaluate((el: HTMLVideoElement) => { el.currentTime = el.duration - 0.4; return el.play(); });
    const replay = strip(page).getByRole('button', { name: T2.fReplay, exact: true });
    await expect(replay).toBeVisible({ timeout: 15_000 });
    await replay.click();
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => !el.paused && el.currentTime < 5)).toBe(true);
  });

  test('targets: every control at least 44 px; the strip does not run under the caption or «Закрити»', async ({ page }) => {
    await openFilm(page);
    for (const el of await strip(page).locator('button, input').all()) {
      const b = (await el.boundingBox())!;
      expect(Math.min(b.width, b.height), 'a control of the strip').toBeGreaterThanOrEqual(44);
    }
    const [s, cap, x] = await Promise.all([strip(page).boundingBox(), page.locator('dialog.viewer .vw-cap').boundingBox(), page.locator('dialog.viewer .vw-x').boundingBox()]);
    expect(s!.y + s!.height, 'the strip ends above the caption').toBeLessThanOrEqual(cap!.y + 1);
    expect(s!.y, 'the strip starts below «Закрити»').toBeGreaterThanOrEqual(x!.y + x!.height - 1);
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`${theme}: the strip reads at 4.5:1 or more, its focus ring shows`, async ({ page }) => {
      await storeTheme(page, theme);
      await openFilm(page);
      const paper = await page.locator('dialog.viewer .vw-film').evaluate(el => getComputedStyle(el).backgroundColor);
      const time = await strip(page).locator('.vw-time').evaluate(el => getComputedStyle(el).color);
      expect(contrast(time, paper), 'the time on the paper').toBeGreaterThanOrEqual(4.5);
      for (const b of await strip(page).locator('button').all()) {
        const [fg, bg] = await b.evaluate(el => [getComputedStyle(el).color, getComputedStyle(el).backgroundColor]);
        expect(contrast(fg, bg), 'an icon on its button').toBeGreaterThanOrEqual(4.5);
      }
      await strip(page).locator('.vw-play').focus();
      await page.keyboard.press('Tab');
      const ring = await strip(page).locator('.vw-seek').evaluate(el => [getComputedStyle(el).outlineStyle, getComputedStyle(el).outlineColor]);
      expect(ring[0], 'the seek bar has a focus ring').not.toBe('none');
      expect(contrast(ring[1], paper), 'the focus ring on the paper').toBeGreaterThanOrEqual(3);
    });
  }
});

test.describe('axe, WCAG 2.1 A/AA', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const theme of ['light', 'dark'] as const) {
    test(`a full template and its viewer, ${theme}: no serious or critical violations`, async ({ page, makeAxeBuilder }) => {
      await storeTheme(page, theme);
      await visit(page, 'uk', route('m6-long'));
      await waitForIdle(page);
      const bad = async () => (await makeAxeBuilder().analyze()).violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`);
      expect(await bad(), 'the page').toEqual([]);
      await printButton(page, 1).click();
      await expect(dialog(page)).toBeVisible();
      await expect(page.locator('dialog.viewer .vw-media img')).toHaveJSProperty('complete', true);
      expect(await bad(), 'the viewer open').toEqual([]);
    });
  }
});
