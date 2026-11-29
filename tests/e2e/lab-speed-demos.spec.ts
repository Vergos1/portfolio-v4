import type { Locator, Page } from '@playwright/test';
import { createTranslator } from 'next-intl';
import { LAB_INPUT_DELAY, LAB_LAYOUT_SHIFT, MATTER_IDLE_MS } from '@/constants';
import { test, expect, LOCALES, MESSAGES, visit, waitForIdle, type Locale } from './support/fixtures';
import { escapeRegExp } from './support/i18n';
import { labSel } from './support/lab.selectors';
import { bringIntoView, changesOverTime, layoutOf, press, waitForLanding } from './support/lab.helpers';

/* «Лабораторія», demos 8–10 (src/components/sections/lab/lab-speed-demos): speed as a visitor feels it.
   The numbers are the browser's own (Layout Instability, Event Timing, rAF), so the tests check them against what the
   demos are built to cause: a page that jumps, a handler busy for 300 ms, widgets that hold the main thread.
   Each demo module is loaded from the registry near the viewport and must not run off screen or in a hidden tab.
   Every test also fails on any console error or uncaught page error (the `page` fixture). */

test.use({ trace: { mode: 'retain-on-first-failure', screenshots: false } }); // the demos animate on every frame
test.describe.configure({ timeout: 60_000 });

/** The lab's strings with ICU formatting, as next-intl renders them. */
const translator = (locale: Locale) => createTranslator({ locale, messages: MESSAGES[locale], namespace: 'lab' });
/** The first whole number in a text ("≈336 мс" → 336). */
const numberIn = (text: string | null) => Number(/\d[\d\s]*/.exec(text ?? '')?.[0].replace(/\D/g, '') ?? NaN); // \s covers no-break spaces
/** A message as a RegExp: each simple argument named in `holes` becomes a (\d+) group. */
function templateRegex(tr: ReturnType<typeof translator>, key: string, holes: string[]): RegExp {
  const marks = Object.fromEntries(holes.map((h, i) => [h, `@@${i}@@`]));
  let src = escapeRegExp((tr as unknown as (k: string, v: Record<string, string>) => string)(key, marks));
  holes.forEach((_, i) => { src = src.split(`@@${i}@@`).join(String.raw`(\d+)`); });
  return new RegExp('^' + src + '$');
}
/**
 * The lab, hydrated: the press puts the first page of a document at its top when React takes it over, so a jump made
 * before that would be undone.
 */
async function openLab(page: Page, locale: Locale) {
  await visit(page, locale, '/lab');
  await waitForIdle(page);
}

/** Two presses right after each other (the second one lands while the first one's work is still going). */
async function pressTwice(page: Page, target: Locator, touch: boolean) {
  await target.scrollIntoViewIfNeeded(); // raw coordinates: the target must be on screen (the press before may have scrolled)
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  for (let i = 0; i < 2; i++) await (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
}
/** A quick double Enter on the focused element: both presses are queued in the browser at once (Chrome DevTools Protocol). */
async function doubleEnter(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const key = (type: 'keyDown' | 'keyUp') => cdp.send('Input.dispatchKeyEvent', {
    type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r', unmodifiedText: '\r' } : {}),
  });
  await Promise.all([key('keyDown'), key('keyUp'), key('keyDown'), key('keyUp')]);
  await cdp.detach();
}
const noHorizontalScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

/** Tap or click the shop page in the phone right on its «Add to cart» button (where it is now, after the jumps). */
async function tapAddToCart(page: Page, demo: Locator, touch: boolean) {
  const at = await demo.evaluate(card => {
    const frame = card.querySelector<HTMLIFrameElement>('.screen iframe')!;
    const add = frame.contentDocument!.getElementById('add')!.getBoundingClientRect();
    const k = card.querySelector('.vp')!.getBoundingClientRect().width / 360;
    return { x: (add.left + add.width / 2) * k, y: (add.top + add.height / 2) * k };
  });
  await press(demo.locator('.tapl'), touch, at);
}

/** Demo 8: open the page and wait until all three late arrivals have landed (the banner is the last one). */
async function openShop(demo: Locator, button: Locator, touch: boolean) {
  await press(button, touch);
  await expect(labSel.shopFrame(demo)).toBeAttached();
  await expect(labSel.clsNumber(demo), 'the browser starts scoring').not.toHaveText('—', { timeout: 10_000 });
  await expect(demo.frameLocator('.screen iframe').locator('#sub'), 'the subscription banner arrives').toBeAttached({ timeout: 10_000 });
}

for (const locale of LOCALES) {
  const t = MESSAGES[locale].lab;
  const tr = translator(locale);
  const cls = new Intl.NumberFormat(locale === 'uk' ? 'uk-UA' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  test.describe(`lab speed demos (${locale})`, () => {
    test('layout shift: the page jumps under the finger, the browser scores it, reserved space keeps it still', async ({ page, isMobile }) => {
      await openLab(page, locale);
      const demo = labSel.demo(page, t.d8t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      await expect(demo.getByText(t.d8idle, { exact: true })).toBeVisible();
      await expect(labSel.clsNumber(demo)).toHaveText('—');
      const modes = demo.getByRole('group', { name: t.d8bar, exact: true });
      await expect(modes.getByRole('button', { name: t.d8s1, pressed: true })).toBeVisible();

      // «Як буває»: the page jumps three times and the visitor's tap lands on «Add to cart» only where it is now
      await openShop(demo, demo.getByRole('button', { name: t.d8b, exact: true }), isMobile);
      await tapAddToCart(page, demo, isMobile);
      const score = labSel.clsScore(demo);
      await expect(score).toHaveAttribute('data-result', 'hit');
      await expect(demo.getByText(t.d8resHit, { exact: true })).toBeVisible();
      await expect(labSel.screenMarks(demo).getByText(t.d8stampHit, { exact: true })).toBeVisible();
      await expect(labSel.screenMarks(demo).getByText(t.d8was, { exact: true }), 'the button\'s first place').toBeVisible();
      await expect(labSel.screenMarks(demo).getByText(t.d8now, { exact: true })).toBeVisible();
      const usual = Number(await score.getAttribute('data-cls'));
      expect(usual, 'three late arrivals without reserved space: a poor CLS').toBeGreaterThan(LAB_LAYOUT_SHIFT.POOR);
      await expect(labSel.clsNumber(demo), 'the number is the browser\'s score').toHaveText(cls.format(usual));
      await expect(demo.getByText(t.vPoor, { exact: true })).toBeVisible();
      await expect(labSel.rulerTag(demo)).toHaveText(cls.format(usual));
      await expect(demo.getByRole('status')).toContainText(t.d8resHit);

      // «Місце під усе»: same content, same delays, the slots are sized up front
      await press(modes.getByRole('button', { name: t.d8s2 }), isMobile);
      await expect(modes.getByRole('button', { name: t.d8s2, pressed: true })).toBeVisible();
      await openShop(demo, demo.getByRole('button', { name: t.d8b2, exact: true }), isMobile);
      await tapAddToCart(page, demo, isMobile);
      await expect(score).toHaveAttribute('data-result', 'hit');
      const reserved = Number(await score.getAttribute('data-cls'));
      expect(reserved, 'reserved space: a good CLS').toBeLessThanOrEqual(LAB_LAYOUT_SHIFT.GOOD);
      await expect(demo.getByText(t.vGood, { exact: true })).toBeVisible();
      await expect(labSel.rulerPens(demo), 'the first run is a pencil tick now').toHaveText(['1']);
      await expect(demo.getByRole('img', { name: `${t.d8rulerLabel} ${tr('d8rulerRuns', { list: `1) ${cls.format(usual)}; 2) ${cls.format(reserved)}` })}`, exact: true })).toBeAttached();
      expect(await noHorizontalScroll(page), 'no horizontal scroll').toBeLessThanOrEqual(0);
    });

    test('layout shift: with a keyboard the crosshair re-aims and Enter taps under it', async ({ page, isMobile }) => {
      test.skip(isMobile, 'a touch screen taps the page itself (previous test)');
      await openLab(page, locale);
      const demo = labSel.demo(page, t.d8t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      const screen = demo.getByRole('button', { name: t.d8tap, exact: true });
      await screen.focus();
      await page.keyboard.press('Enter'); // opens the page from the screen itself
      await expect(demo.getByRole('status')).toHaveText(t.d8opening);
      await expect(demo.frameLocator('.screen iframe').locator('#sub')).toBeAttached({ timeout: 10_000 });
      await page.keyboard.press('ArrowDown'); // the crosshair stays on the button, at its place now
      await page.keyboard.press('Enter');
      await expect(labSel.clsScore(demo)).toHaveAttribute('data-result', 'hit', { timeout: 10_000 });
      await expect(demo.getByText(t.d8resHit, { exact: true })).toBeVisible();
    });

    test('layout shift: a run stops when the card leaves the screen', async ({ page, isMobile }) => {
      await openLab(page, locale);
      const demo = labSel.demo(page, t.d8t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      await press(demo.getByRole('button', { name: t.d8b, exact: true }), isMobile);
      await expect(labSel.clsNumber(demo)).not.toHaveText('—', { timeout: 10_000 });
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await expect(demo).toHaveAttribute('data-run-state', 'aborted');
      await bringIntoView(demo);
      await expect(labSel.stage(demo).getByText(t.d8abort, { exact: true }), 'said in the notes').toBeVisible();
      await expect(demo.getByRole('status'), 'and to screen readers').toHaveText(t.d8abort);
      await expect(demo.getByRole('button', { name: t.d8b, exact: true }), 'ready for a new run').not.toHaveAttribute('aria-disabled', 'true');
    });

    test('input delay: every press is printed with the browser\'s numbers, feedback first answers at once', async ({ page, isMobile }) => {
      await openLab(page, locale);
      const demo = labSel.demo(page, t.d9t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      const order = demo.getByRole('button', { name: t.d9btn, exact: true });
      const lines = demo.getByRole('listitem');
      const modes = demo.getByRole('group', { name: t.d9bar, exact: true });
      await expect(demo.getByText(t.d9rEmpty, { exact: true })).toBeVisible();
      await expect(modes.getByRole('button', { name: t.d9s1, pressed: true })).toBeVisible();

      // «Спершу робота»: the handler holds the thread for 300 ms, so the press waits at least that long for a frame
      await press(order, isMobile);
      await expect(lines, 'one receipt line').toHaveCount(1, { timeout: 10_000 });
      await expect(demo.getByText(t.d9stampOk, { exact: true })).toBeVisible();
      const worst = Number(await demo.getAttribute('data-worst'));
      expect(worst, 'INP covers the 300 ms of work').toBeGreaterThanOrEqual(LAB_INPUT_DELAY.WORK);
      // the cells of a line («№1  ≈336 мс  verdict») stand in their own columns, with no spaces between them in the text
      await expect(lines.first()).toContainText(tr('d9rLine', { n: 1, ms: worst, verdict: '' }).replace(/\s{2,}/g, ''));
      await expect(demo.getByText(tr('d9rWorst', { ms: worst }), { exact: true })).toBeVisible();
      await expect(labSel.rulerTag(demo)).toHaveText(new RegExp(`^${worst}\\D`));
      await expect(lines.first().getByText(templateRegex(tr, 'd9rSplit', ['a', 'b', 'c'])), 'the split, in words for screen readers').toBeAttached();
      await expect(labSel.splitBars(demo).first().locator('i')).toHaveCount(3);

      // «Очистити чек» empties the receipt and starts a new visit (presses within 1.5 s of each other are one burst)
      const clear = demo.getByRole('button', { name: t.d9b, exact: true });
      await press(clear, isMobile);
      await expect(lines).toHaveCount(0);
      await expect(demo.getByText(t.d9rEmpty, { exact: true })).toBeVisible();
      await expect(demo.getByRole('status')).toHaveText(t.d9liveClear);

      // a second press while the first one works: the shop gets a duplicate
      await pressTwice(page, order, isMobile);
      await expect(lines).toHaveCount(2, { timeout: 15_000 });
      await expect(demo).toHaveAttribute('data-dups', '1');
      await expect(demo.getByText(t.d9stampDup, { exact: true })).toBeVisible();
      await expect(demo.getByText(tr('d9rOrders', { n: 2, dups: 1 }), { exact: true })).toBeVisible();
      await press(clear, isMobile);
      await expect(lines).toHaveCount(0);

      // «Спершу відгук»: the button answers in the next frame and ignores a repeat while it works
      await press(modes.getByRole('button', { name: t.d9s2 }), isMobile);
      // the repeat has to land while the button works (~330 ms). Playwright sends each input event only after the
      // renderer answered the previous one, which under load can be after the work, where a second order is right.
      // So the double press is queued at once, as a quick double Enter (a button activates on Enter keydown).
      await order.focus();
      await doubleEnter(page);
      await expect(lines).toHaveCount(2, { timeout: 15_000 });
      await expect(demo.getByText(t.d9rIgnored, { exact: true })).toBeVisible();
      await expect(demo).toHaveAttribute('data-orders', '1');
      // the order itself answers in the next frame: a good INP (the ignored repeat may wait longer for its frame, and says so)
      const answered = Number(/≈(\d+)/.exec((await lines.first().textContent()) ?? '')?.[1] ?? 0);
      expect(answered, 'feedback first is a good INP').toBeLessThanOrEqual(LAB_INPUT_DELAY.GOOD);
      await expect(lines.first()).toContainText(t.vGood);
      await expect(order, 'the work is done').not.toHaveAttribute('aria-busy', 'true');
      expect(await noHorizontalScroll(page), 'no horizontal scroll').toBeLessThanOrEqual(0);
    });

    test('bus lane: widgets hold the main thread and the meter shows it, the CSS lane keeps moving', async ({ page, isMobile }) => {
      await openLab(page, locale);
      const demo = labSel.demo(page, t.d10t);
      const stage = labSel.stage(demo);
      await bringIntoView(stage);
      await waitForLanding(demo);
      const fps = labSel.fpsNumber(demo);
      await expect(fps, 'the meter counts frames').toHaveText(/^\d+$/, { timeout: 10_000 });
      const readout = () => demo.locator('.fps').evaluate(p => [p.querySelector('b')!.textContent, p.querySelector('span')!.textContent]);
      const [n, words] = await readout(); // one read: the readout changes four times a second
      expect(words, 'the words agree with the number').toBe(tr('d10fps', { n: Number(n) }));
      const x = (car: Locator) => async () => (await car.boundingBox())?.x;
      expect(await changesOverTime(page, x(labSel.cssCar(demo))), 'the CSS label drives').toBe(true);
      expect(await changesOverTime(page, x(labSel.jsCar(demo))), 'the GSAP label drives').toBe(true);

      const widgets = t.d10widgets as { name: string; cost: string }[];
      const add = demo.getByRole('button', { name: t.d10b, exact: true });
      const sticker = (i: number) => demo.getByRole('button', { name: tr('d10remove', { name: widgets[i].name }), exact: true });
      await press(add, isMobile);
      await expect(sticker(0)).toBeVisible();
      await expect(sticker(0)).toContainText(widgets[0].cost);
      await expect(demo).toHaveAttribute('data-widgets', '1');
      // the buttons sit above the stage: on a phone pressing one scrolls it into view, and widgets only tick while
      // the stage is 60% on screen (the load gate). The visitor looks at the road again:
      await bringIntoView(stage);
      // the chat holds the thread for 120 ms every 1.5 s: the meter, which rides the same lane, sees a frame that long
      const longest = templateRegex(tr, 'd10long', ['ms']);
      const longestMs = async () => Number(longest.exec((await demo.getByText(longest).textContent()) ?? '')?.[1]);
      await expect.poll(longestMs, { message: 'a long frame shows up', timeout: 10_000 }).toBeGreaterThanOrEqual(100);
      expect(await changesOverTime(page, x(labSel.cssCar(demo))), 'the bus lane still moves').toBe(true);

      for (let i = 1; i < widgets.length; i++) await press(add, isMobile);
      for (let i = 0; i < widgets.length; i++) await expect(sticker(i)).toBeVisible();
      await expect(add, 'no room for a sixth').toHaveAttribute('aria-disabled', 'true');
      await expect(add).toHaveAttribute('title', t.d10full);

      // one sticker comes off by itself; from the keyboard Delete takes it off and the focus moves to its neighbour
      await press(sticker(0), isMobile);
      await expect(sticker(0)).toHaveCount(0);
      await expect(demo).toHaveAttribute('data-widgets', String(widgets.length - 1));
      if (!isMobile) {
        await sticker(1).focus();
        await page.keyboard.press('Delete');
        await expect(sticker(1)).toHaveCount(0);
        await expect(sticker(2)).toBeFocused();
      }
      await press(demo.getByRole('button', { name: t.d10clear, exact: true }), isMobile);
      await expect(demo).toHaveAttribute('data-widgets', '0');
      await expect(demo.getByRole('button', { name: t.d10clear, exact: true })).toBeHidden();
      await expect(add).not.toHaveAttribute('aria-disabled', 'true');

      // «Стоп» holds both lanes and the meter
      const stop = demo.getByRole('button', { name: t.d10c, exact: true });
      await press(stop, isMobile);
      await expect(stop).toHaveAttribute('aria-pressed', 'true');
      expect(await changesOverTime(page, x(labSel.cssCar(demo))), 'stopped: CSS').toBe(false);
      expect(await changesOverTime(page, x(labSel.jsCar(demo))), 'stopped: GSAP').toBe(false);
      await press(stop, isMobile);
      await expect(stop).toHaveAttribute('aria-pressed', 'false');
      expect(await changesOverTime(page, x(labSel.cssCar(demo))), 'going again').toBe(true);
      expect(await noHorizontalScroll(page), 'no horizontal scroll').toBeLessThanOrEqual(0);
    });

    test('the speed demos load near the screen and do no work off screen or in a hidden tab', async ({ page, isMobile }) => {
      // every rAF, timeout and interval callback is counted by the script that scheduled it
      await page.addInitScript(() => {
        const counts: Record<string, number> = {};
        Object.assign(window, { __work: counts });
        const origin = () => /(https?:\/\/[^\s)]+?\.js)/.exec(new Error().stack ?? '')?.[1] ?? '?';
        for (const name of ['requestAnimationFrame', 'setTimeout', 'setInterval'] as const) {
          const native = window[name] as (fn: unknown, ...rest: unknown[]) => number;
          Object.assign(window, {
            [name]: (fn: unknown, ...rest: unknown[]) => {
              if (typeof fn !== 'function') return native.call(window, fn, ...rest);
              const src = origin();
              return native.call(window, (...args: unknown[]) => { counts[src] = (counts[src] ?? 0) + 1; return (fn as (...a: unknown[]) => unknown)(...args); }, ...rest);
            },
          });
        }
      });
      await openLab(page, locale);
      // the page's own lazy chunks (Matter.js for demo 2, fetched when idle, MATTER_IDLE_MS at the latest) are in first:
      // what loads after this is the speed demos' modules
      await waitForIdle(page, { quietMs: MATTER_IDLE_MS + 500 });
      const scripts = () => page.evaluate(() => performance.getEntriesByType('resource').filter(e => (e as PerformanceResourceTiming).initiatorType === 'script').map(e => e.name));
      const before = new Set(await scripts());
      const demo = labSel.demo(page, t.d10t);
      await bringIntoView(labSel.stage(demo));
      await waitForLanding(demo);
      await expect(labSel.fpsNumber(demo), 'the bus lane runs').toHaveText(/^\d+$/, { timeout: 10_000 });
      const lazy = (await scripts()).filter(s => !before.has(s));
      expect(lazy.length, 'the demo modules are imported only once their cards come near').toBeGreaterThan(0);
      const work = () => page.evaluate(urls => urls.reduce((n, u) => n + ((window as unknown as { __work: Record<string, number> }).__work[u] ?? 0), 0), lazy);

      await press(demo.getByRole('button', { name: t.d10b, exact: true }), isMobile); // a widget: an interval that busy-waits
      const onScreen = await work();
      await expect.poll(work, { message: 'on screen the demo works every frame' }).toBeGreaterThan(onScreen + 10);

      // scrolled away: after the last pending note (2 s) nothing of the demos runs, the bus lane's animation is paused
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await expect.poll(() => labSel.cssCar(demo).evaluate(car => car.getAnimations()[0]?.playState), { message: 'the bus lane pauses' }).toBe('paused');
      await page.waitForTimeout(2_500); // let the announcement scheduled on the press (2 s) fire
      const away = await work();
      await page.waitForTimeout(1_500);
      expect(await work(), 'no rAF, timeout or interval of the demos while off screen').toBe(away);
      expect(await changesOverTime(page, async () => labSel.jsCar(demo).evaluate(car => getComputedStyle(car).transform)), 'the GSAP label waits too').toBe(false);

      // back on screen it runs again; a hidden tab stops it the same way
      await bringIntoView(labSel.stage(demo));
      await expect.poll(work, { message: 'running again on screen' }).toBeGreaterThan(away + 10);
      const setHidden = (hidden: boolean) => page.evaluate(h => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
        Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (h ? 'hidden' : 'visible') });
        document.dispatchEvent(new Event('visibilitychange'));
      }, hidden);
      await setHidden(true);
      await page.waitForTimeout(500); // a frame or interval already queued may still land
      const hidden = await work();
      await page.waitForTimeout(1_500);
      expect(await work(), 'nothing runs in a hidden tab').toBe(hidden);
      await setHidden(false);
      await expect.poll(work, { message: 'running again in a visible tab' }).toBeGreaterThan(hidden + 10);
    });
  });
}

test.describe('lab speed demos with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const locale of LOCALES) {
    const t = MESSAGES[locale].lab;
    const tr = translator(locale);

    test(`nothing travels, metronomes and a punch strip carry the idea (${locale})`, async ({ page, isMobile }) => {
      await openLab(page, locale);
      // demo 10: the labels stay on the line, the meter is a still strip of cells
      const demo = labSel.demo(page, t.d10t);
      await bringIntoView(labSel.stage(demo));
      await expect(demo).toHaveCSS('opacity', '1');
      await expect(labSel.fpsNumber(demo)).toHaveText(/^\d+$/, { timeout: 10_000 });
      const cars = [labSel.jsCar(demo), labSel.cssCar(demo)];
      for (const car of cars) expect(await changesOverTime(page, () => layoutOf(car)), 'the label stays put').toBe(false);
      const caption = labSel.meterCaption(demo);
      await expect(caption, 'the strip says how many cells make a second').not.toHaveText(t.d10meterCap, { timeout: 10_000 });
      await expect(caption).toHaveText(tr('d10strip', { n: numberIn(await caption.textContent()) }));
      await expect(labSel.metronomes(demo).first(), 'metronomes wait for the first widget').toBeHidden();
      await press(demo.getByRole('button', { name: t.d10b, exact: true }), isMobile);
      for (const m of await labSel.metronomes(demo).all()) await expect(m).toBeVisible();
      const [jsSquare, cssSquare] = [labSel.metronomeSquares(demo).first(), labSel.metronomeSquares(demo).last()];
      const tick = () => jsSquare.evaluate(b => getComputedStyle(b).opacity);
      const first = await tick();
      // the square flips every 250 ms: sample it often (the default back-off of 100, 250, 500 ms can hit one phase every time)
      await expect.poll(tick, { message: 'the JS metronome ticks', intervals: [50], timeout: 2_000 }).not.toBe(first);
      await expect(cssSquare).toHaveCSS('animation-name', 'd10blink');
      for (const car of cars) expect(await changesOverTime(page, () => layoutOf(car)), 'still no travel').toBe(false);

      // demo 8: the run works, the stamp is put down in place
      const d8 = labSel.demo(page, t.d8t);
      await bringIntoView(d8);
      await openShop(d8, d8.getByRole('button', { name: t.d8b, exact: true }), isMobile);
      await tapAddToCart(page, d8, isMobile);
      await expect(labSel.clsScore(d8)).toHaveAttribute('data-result', 'hit');
      const stamp = labSel.screenMarks(d8).getByText(t.d8stampHit, { exact: true });
      await expect(stamp).toBeVisible();
      await expect(stamp).toHaveCSS('opacity', '1');

      // demo 9: the receipt prints without motion
      const d9 = labSel.demo(page, t.d9t);
      await bringIntoView(d9);
      await press(d9.getByRole('button', { name: t.d9btn, exact: true }), isMobile);
      await expect(d9.getByRole('listitem')).toHaveCount(1, { timeout: 10_000 });
      await expect(d9.getByText(t.d9stampOk, { exact: true })).toBeVisible();
    });
  }
});
