/* The filter of «Роботи», frame by frame, in both languages, on desktop and on mobile:
   - after each filter the cards sit in the slots of the new layout (works-wall.layout.ts), fully shown, with no styles
     left over from the animation, and the counter and the pressed button match;
   - while the cards glide: the ones that stay never pile up on each other, new ones come in near their own row, the
     wall never gets shorter than both its old and its new height, the leaving ones are still shown at first but take
     no clicks or taps, and no card ever flashes back to full opacity on its way out;
   - quick clicks, a click while the first prints are still being taped on, a click deep down the wall, the NDA stamp;
   - under reduced motion the new layout is there on the next frame;
   - no horizontal scroll at any moment. */
import type { Page } from '@playwright/test';
import { PROJECTS } from '@/content/projects';
import { test, expect, LOCALES, MESSAGES, path, visit, waitForIdle, sel, type Locale } from './support/fixtures';
import { BUTTON, WALL, expectedWidths, overlap, record, settled, type Filter, type Frame } from './support/works-filter.helpers';

test.describe.configure({ timeout: 90_000 });

const USED = [...new Set(PROJECTS.map(p => p.type))];
const shownFor = (f: Filter) => PROJECTS.filter(p => f === 'all' || p.type === f).map(p => p.slug);
const pad = (n: number) => String(n).padStart(2, '0');
/** A frame of the recording counts as «the start» of a press for this long (ms). */
const FIRST_FRAMES = 100;

/** Open «Роботи», wait until it is hydrated and quiet, and put the filter bar near the top of the screen. */
async function open(page: Page, locale: Locale) {
  await visit(page, locale, '/works');
  await waitForIdle(page, { timeout: 45_000 });
  await expect(sel.clock(page)).toHaveText(/\d\d:\d\d$/); // the clock only ticks after hydration
  await page.evaluate(() => {
    const bar = document.querySelector('.wbar')!;
    window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - 100, behavior: 'instant' });
  });
  await waitForIdle(page);
}

/** The settled wall shows exactly the cards of `f`, in their slots, fully shown, with clean styles, counted and pressed. */
async function expectLayout(page: Page, f: Filter) {
  await settled(page);
  const want = shownFor(f);
  const state = await record(page, 0, []);
  const last = state[state.length - 1];
  const on = last.cards.filter(c => !c.off);
  expect(on.map(c => c.slug), `cards on the wall for «${f}»`).toEqual(want);
  expect(last.cards.filter(c => c.off).every(c => c.display === 'none'), 'filtered-out cards are gone').toBe(true);
  const widths = await expectedWidths(page, want.length);
  on.forEach((c, i) => {
    expect(c.w, `${c.slug}: width of slot ${i + 1} of ${want.length}`).toBeCloseTo(widths[i], 0);
    expect(c.opacity, `${c.slug}: fully shown`).toBe(1);
  });
  expect(last.cards.filter(c => c.inline).map(c => `${c.slug} {${c.inline}}`), 'no inline styles left on the cards').toEqual([]);
  expect(last.wallInline, 'no inline styles left on the wall').toBe('');
  await expect(page.locator('.wbar .cnt b')).toHaveText(pad(want.length));
  await expect(page.locator(BUTTON(f))).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.filters button[aria-pressed="true"]')).toHaveCount(1);
}

/** Frame-by-frame checks of one press: `before` and `after` are the cards on the wall before and after it. */
function expectSmooth(frames: Frame[], before: string[], after: string[], label: string) {
  const leaving = before.filter(s => !after.includes(s)), entering = after.filter(s => !before.includes(s));
  const h0 = frames[0].wallH, h1 = frames[frames.length - 1].wallH, final = frames[frames.length - 1];
  const finalY = new Map(final.cards.map(c => [c.slug, c.y + c.h / 2]));
  const pressed = frames[1].t; // frame 0 is the wall before the press, frame 1 the first one after it
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i], prev = frames[i - 1];
    const at = `${label}, ${f.t} ms`;
    expect(f.overflowX, `${at}: no horizontal scroll`).toBeLessThanOrEqual(0);
    expect(f.wallH, `${at}: the wall never gets shorter than before and after`).toBeGreaterThanOrEqual(Math.min(h0, h1) - 1);
    for (const c of f.cards) {
      if (i > 0 && leaving.includes(c.slug)) {
        if (f.t - pressed <= FIRST_FRAMES) expect(c.display, `${at}: ${c.slug} is still shown as it leaves`).not.toBe('none');
        if (c.display !== 'none') {
          expect(c.pointer, `${at}: leaving ${c.slug} takes no pointer events`).toBe('none');
          expect(c.hit, `${at}: a click on leaving ${c.slug} reaches the cards that stay`).not.toBe(c.slug);
          const was = prev?.cards.find(p => p.slug === c.slug);
          if (was && was.display !== 'none') expect(c.opacity, `${at}: leaving ${c.slug} never flashes back`).toBeLessThanOrEqual(was.opacity + 0.02);
        }
      }
      if (entering.includes(c.slug) && c.display !== 'none') {
        const dy = Math.abs(c.y + c.h / 2 - finalY.get(c.slug)!);
        expect(dy, `${at}: entering ${c.slug} comes in near its own row`).toBeLessThanOrEqual(Math.max(120, c.h * 0.6));
      }
    }
    const staying = f.cards.filter(c => !c.off && c.display !== 'none' && !entering.includes(c.slug));
    for (let a = 0; a < staying.length; a++) for (let b = a + 1; b < staying.length; b++) {
      expect(overlap(staying[a], staying[b]), `${at}: ${staying[a].slug} and ${staying[b].slug} do not pile up`).toBeLessThanOrEqual(0.1);
    }
  }
}

for (const locale of LOCALES) {
  test.describe(`works filter (${locale})`, () => {
    test('each filter glides the cards into the slots of the new layout', async ({ page }) => {
      await open(page, locale);
      let current: Filter = 'all';
      for (const f of [...USED, 'all'] as Filter[]) {
        const frames = await record(page, 1400, [{ at: 0, f }]);
        expectSmooth(frames, shownFor(current), shownFor(f), `«${current}» → «${f}»`);
        await expectLayout(page, f);
        current = f;
      }
    });

    test('six clicks 150 ms apart end in the layout of the last one, with no card flashing', async ({ page }) => {
      await open(page, locale);
      const seq: Filter[] = [USED[0], 'all', USED[1], USED[USED.length - 1], 'all', USED[2]];
      const frames = await record(page, seq.length * 150 + 1400, seq.map((f, i) => ({ at: i * 150, f })));
      for (let i = 1; i < frames.length; i++) {
        for (const c of frames[i].cards) {
          const was = frames[i - 1].cards.find(p => p.slug === c.slug)!;
          const at = `${frames[i].t} ms`;
          expect(frames[i].overflowX, `${at}: no horizontal scroll`).toBeLessThanOrEqual(0);
          if (c.off && c.display !== 'none') {
            expect(c.pointer, `${at}: leaving ${c.slug} takes no pointer events`).toBe('none');
            if (was.display !== 'none') expect(c.opacity, `${at}: leaving ${c.slug} never flashes back`).toBeLessThanOrEqual(was.opacity + 0.02);
          }
        }
      }
      await expectLayout(page, seq[seq.length - 1]);
    });

    test('a click while the first prints are being taped on hands them over smoothly', async ({ page }) => {
      // the first prints are taped on as the wall comes out from under the press sheet: arrive through a page transition,
      // with the wall's motion code already in (the first visit fetched it). A full load with no sheet keeps its first
      // screen as it is (motion-lifecycle.spec.ts), so it has nothing to hand over
      const footerLink = (name: string) => page.getByRole('contentinfo').getByRole('link', { name, exact: true });
      await visit(page, locale, '/works');
      await waitForIdle(page);
      await footerLink(MESSAGES[locale].common.navHome).click();
      await expect(page).toHaveURL(path(locale, '/'));
      await waitForIdle(page);
      const recording = record(page, 1200, [{ at: 0, f: USED[0] }], true);
      await footerLink(MESSAGES[locale].common.navWorks).click();
      const frames = await recording;
      for (let i = 1; i < frames.length; i++) {
        // the limits are per 60 fps frame: a frame the browser drops (a busy machine, the moment the sheet leaves) is time
        // passing, not a pop, so the allowance grows with the time since the previous frame
        const k = Math.max(1, (frames[i].t - frames[i - 1].t) / (1000 / 60));
        for (const c of frames[i].cards) {
          const was = frames[i - 1].cards.find(p => p.slug === c.slug)!;
          const at = `${frames[i].t} ms, ${c.slug}`;
          expect(c.print - was.print, `${at}: the print does not pop in`).toBeLessThanOrEqual(0.4 * k);
          expect(c.text - was.text, `${at}: the text does not pop in`).toBeLessThanOrEqual(0.4 * k);
          expect(was.coverClip - c.coverClip, `${at}: the cover does not pop open`).toBeLessThanOrEqual(35 * k);
        }
      }
      await waitForIdle(page, { timeout: 45_000 });
      await expectLayout(page, USED[0]);
    });

    test('deep down the wall the page follows the wall and does not jump when the filter ends', async ({ page }) => {
      await open(page, locale);
      const nda = PROJECTS.find(p => p.nda)!;
      await page.evaluate(wall => {
        const w = document.querySelector(wall)!.getBoundingClientRect();
        window.scrollTo({ top: w.top + window.scrollY + w.height * 0.6, behavior: 'instant' });
      }, WALL);
      await waitForIdle(page);
      const frames = await record(page, 1600, [{ at: 0, f: nda.type }]);
      for (let i = 1; i < frames.length; i++) {
        const dy = Math.abs(frames[i].scrollY - frames[i - 1].scrollY), dh = Math.abs(frames[i].wallH - frames[i - 1].wallH);
        expect(dy, `${frames[i].t} ms: the scroll moves only as far as the wall changes`).toBeLessThanOrEqual(dh + 2);
      }
      await expectLayout(page, nda.type);
    });

    test('the NDA stamp lands last after a filter brings its print back', async ({ page }) => {
      await open(page, locale);
      const nda = PROJECTS.find(p => p.nda)!;
      const other = USED.find(type => type !== nda.type)!;
      await page.locator(BUTTON(other)).click();
      await expectLayout(page, other);
      const frames = await record(page, 3000, [{ at: 0, f: nda.type }]);
      const stampOf = (f: Frame) => f.cards.find(c => c.slug === nda.slug)!.stamp!;
      const flipEnd = frames.find(f => f.t > 50 && f.wallInline === '')?.t ?? Infinity;
      for (const f of frames.filter(f => f.t < flipEnd)) expect(stampOf(f), `${f.t} ms: the stamp waits for its print`).toBeLessThanOrEqual(0.01);
      expect(frames.some(f => stampOf(f) > 0.01 && stampOf(f) < 0.99), 'the stamp lands (it animates in)').toBe(true);
      expect(stampOf(frames[frames.length - 1]), 'the stamp has landed').toBe(1);
    });
  });
}

test.describe('works filter under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const locale of LOCALES) {
    test(`the new layout is there on the next frame (${locale})`, async ({ page }) => {
      await open(page, locale);
      for (const f of [USED[0], 'all'] as Filter[]) {
        const frames = await record(page, 40, [{ at: 0, f }]);
        const next = frames[1] ?? frames[0];
        const on = next.cards.filter(c => c.display !== 'none').map(c => c.slug);
        expect(on, `cards on the wall right after «${f}»`).toEqual(shownFor(f));
        expect(next.overflowX).toBeLessThanOrEqual(0);
        await expectLayout(page, f);
      }
    });
  }
});
