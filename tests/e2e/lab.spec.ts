import type { Page } from '@playwright/test';
import { projectsFor } from '@/content/projects';
import { LAB_PAGE_TURN_PIN } from '@/constants';
import { test, expect, DEFAULT_LOCALE, LOCALES, MESSAGES, path, setCats, visit, waitForIdle, type Locale } from './support/fixtures';
import { escapeRegExp } from './support/i18n';
import { labSel } from './support/lab.selectors';
import {
  bringIntoView, changesOverTime, columnCount, glyphsOf, layoutOf, maxShift, nextFrames, oneOf, pixelsOf, placeTop, press,
  readingOrder, signatureDistance, stillShot, waitForLanding, waitForRest, weightsOf,
} from './support/lab.helpers';

/* «Лабораторія» (/lab): a cork board of live demos (src/components/sections/lab).
   Texts come from messages/*.json and the Flip grid's projects from src/content, so the tests follow the content.
   The mobile project is a touch screen: no hover, taps instead of clicks, phones get their own fallbacks.
   Every test also fails on any console error or uncaught page error (the `page` fixture). */

/* The demos animate on every frame, so a trace screencast records a frame on every frame too (15 MB per test):
   that slows the test and makes closing the context time out. Traces keep actions and DOM snapshots. */
test.use({ trace: { mode: 'retain-on-first-failure', screenshots: false } });
test.describe.configure({ timeout: 60_000 }); // physics, WebGL and a dozen measured animations per test

/** Demo titles d1t, d2t… in board order: a new demo in the messages is checked too. */
const demoTitles = (locale: Locale) => Object.entries(MESSAGES[locale].lab)
  .filter((entry): entry is [string, string] => /^d\d+t$/.test(entry[0]) && typeof entry[1] === 'string')
  .sort(([a], [b]) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10))
  .map(([, title]) => title);

/** Labels, cat stickers and buttons of the label confetti demo. */
function confetti(page: Page, locale: Locale) {
  const t = MESSAGES[locale].lab;
  const demo = labSel.demo(page, t.d2t);
  const stage = demo.getByRole('img', { name: t.d2stage, exact: true });
  return {
    demo, stage,
    labels: stage.getByText(oneOf(t.d2words)),
    cats: labSel.confettiCats(stage),
    addCat: demo.getByRole('button', { name: t.d2c, exact: true }),
    clear: demo.getByRole('button', { name: t.d2b, exact: true }),
  };
}

/** Bring every demo on screen once, so each of them has started (physics, canvases, WebGL, scroll scrub). */
async function startEveryDemo(page: Page, locale: Locale) {
  for (const title of demoTitles(locale)) {
    const demo = labSel.demo(page, title);
    await bringIntoView(demo);
    await waitForLanding(demo);
  }
}

const isLoaded = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

for (const locale of LOCALES) {
  const t = MESSAGES[locale].lab;
  const common = MESSAGES[locale].common;
  const titles = demoTitles(locale);
  const projects = projectsFor(locale);
  const names = projects.map(p => p.title);
  const collator = new Intl.Collator(locale);
  const byName = [...names].sort(collator.compare);
  const byYear = [...projects].sort((a, b) => b.year - a.year || collator.compare(a.title, b.title)).map(p => p.title);
  const typeOf = new Map(projects.map(p => [p.title, p.type]));
  /** Tiles of one type stand together. */
  const groupedByType = (order: string[]) => {
    const runs = order.map(n => typeOf.get(n)).filter((type, i, all) => i === 0 || type !== all[i - 1]);
    return new Set(runs).size === runs.length;
  };

  test.describe(`lab (${locale})`, () => {
    test('every demo is pasted onto the board with a live stage', async ({ page }) => {
      await visit(page, locale, '/lab');
      // read as one word: the cut-out half is hidden from the name, a visually hidden copy carries it
      await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(`${t.hA}${t.hBLabel}`);
      const board = page.getByRole('region', { name: t.demosLabel, exact: true });
      await expect(board.getByRole('article')).toHaveCount(titles.length);
      for (const title of titles) {
        const demo = labSel.demo(page, title);
        await expect(demo.getByRole('heading', { level: 2, name: title, exact: true })).toBeVisible();
        await bringIntoView(demo);
        await waitForLanding(demo);
        const stage = labSel.stage(demo);
        await expect(stage, `${title}: stage`).toBeVisible();
        await expect(stage, `${title}: stage on screen`).toBeInViewport();
        const box = await stage.boundingBox();
        expect(box?.width ?? 0, `${title}: stage width`).toBeGreaterThan(200);
        expect(box?.height ?? 0, `${title}: stage height`).toBeGreaterThan(200);
      }
      await waitForIdle(page);
    });

    test('runaway letters spell the phrase and scatter on the button', async ({ page, isMobile }) => {
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d1t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      // the hint matches the device: dodge with a mouse, tap on a touch screen
      await expect(demo.getByText(isMobile ? t.d1h2t : t.d1h2, { exact: true })).toBeVisible();

      const phrase = t.d1p.replace(/\s+/g, '');
      const letters = labSel.cutLetters(demo);
      await expect(letters).toHaveCount([...phrase].length);
      expect((await glyphsOf(letters)).join(''), 'the letters spell the phrase').toBe(phrase);
      for (const letter of await letters.all()) await expect(letter).toBeVisible();
      // screen readers and search engines get the phrase once, as text
      await expect(demo.getByText(new RegExp(`^${escapeRegExp(t.d1p)}$`, 'i'))).toBeAttached();

      const home = await waitForRest(letters); // the fly-in is over
      const scatterAndReturn = async () => {
        await expect.poll(async () => maxShift(home, await layoutOf(letters)), { message: 'the letters fly apart' }).toBeGreaterThan(60);
        await expect.poll(async () => maxShift(home, await layoutOf(letters)), { message: 'a spring brings them home', timeout: 8_000 }).toBeLessThan(2);
      };
      await press(demo.getByRole('button', { name: t.d1b, exact: true }), isMobile);
      await scatterAndReturn();
      if (isMobile) {
        await press(labSel.stage(demo), true); // on a phone a tap on the letters scatters them too
        await scatterAndReturn();
      }
    });

    test('runaway letters dodge the cursor', async ({ page, isMobile }) => {
      test.skip(isMobile, 'touch screens have no hover: there a tap scatters the letters (previous test)');
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d1t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      const letters = labSel.cutLetters(demo);
      const home = await waitForRest(letters);
      const i = Math.floor(home.length / 2);
      const box = (await letters.nth(i).boundingBox())!;
      // the cursor comes in and stops just left of a letter in the middle
      await page.mouse.move(box.x + box.width / 2 - 25, box.y + box.height / 2, { steps: 6 });
      await expect.poll(async () => maxShift([home[i]], [(await layoutOf(letters))[i]]), { message: 'the letter steps aside' }).toBeGreaterThan(30);
      // the cursor leaves the board: every letter springs back
      await page.mouse.move(1, 1);
      await expect.poll(async () => maxShift(home, await layoutOf(letters)), { message: 'letters are home again' }).toBeLessThan(2);
    });

    test('label confetti: a click drops a label, the cat button a cat, and clear empties the pile', async ({ page, isMobile }) => {
      await visit(page, locale, '/lab');
      const { demo, stage, labels, cats, addCat, clear } = confetti(page, locale);
      await bringIntoView(demo);
      await waitForLanding(demo);
      // the first labels fall in as soon as the demo is on screen
      await expect.poll(() => labels.count(), { message: 'labels fall in' }).toBeGreaterThan(0);
      await expect(labels.first()).toBeVisible();
      const dropped = await labels.count();

      const { width } = (await stage.boundingBox())!;
      await press(stage, isMobile, { x: width / 2, y: 24 });
      await expect(labels, 'a click adds one label').toHaveCount(dropped + 1);

      await expect(cats).toHaveCount(0);
      await press(addCat, isMobile);
      await expect(cats, 'the cat button adds one cat').toHaveCount(1);
      await expect(cats.first()).toBeVisible();
      await expect.poll(() => cats.first().evaluate(isLoaded), { message: 'the cat picture loads' }).toBe(true);

      const pile = await labels.allTextContents();
      await press(clear, isMobile);
      await expect(cats, 'clear takes the cat out').toHaveCount(0);
      for (const text of pile) await expect(stage.getByText(text, { exact: true }), `«${text}» is cleared`).toHaveCount(0);
      // …and drops a fresh handful of labels on the empty board
      await expect.poll(() => labels.count(), { message: 'a fresh handful falls' }).toBeGreaterThan(0);
      expect(await labels.count()).toBeLessThan(pile.length);
    });

    test('serious mode keeps the label confetti but takes the cats out', async ({ page, isMobile }) => {
      await setCats(page, 'off', { via: 'storage' });
      await visit(page, locale, '/lab');
      const { demo, stage, labels, cats, addCat } = confetti(page, locale);
      await bringIntoView(demo);
      await waitForLanding(demo);
      await expect.poll(() => labels.count(), { message: 'labels fall without cats too' }).toBeGreaterThan(0);
      await expect(addCat, 'no cat button with cats off').toBeHidden();
      const { width } = (await stage.boundingBox())!;
      const dropped = await labels.count();
      await press(stage, isMobile, { x: width / 2, y: 24 });
      await expect(labels).toHaveCount(dropped + 1);

      await setCats(page, 'on');
      await press(addCat, isMobile);
      await expect(cats).toHaveCount(1);
      await expect(cats.first()).toBeVisible();

      await setCats(page, 'off');
      await expect(addCat).toBeHidden();
      await expect(cats.filter({ visible: true }), 'the cat leaves the pile').toHaveCount(0);
      await expect(labels, 'the labels stay').toHaveCount(dropped + 1);
    });

    test('halftone canvas draws dots and switches them to colour', async ({ page, isMobile }) => {
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d3t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      await waitForIdle(page); // the photo is in
      const canvas = labSel.canvas(demo);
      await expect(canvas).toBeVisible();
      const shot = async () => pixelsOf(page, await canvas.screenshot({ scale: 'css' }));

      await expect.poll(async () => (await shot()).ink, { message: 'black dots are drawn' }).toBeGreaterThan(0.1);
      const mono = await shot();
      expect(mono.paper, 'paper shows between the dots').toBeGreaterThan(0.2);
      expect(mono.orange, 'no colour yet').toBeLessThan(0.02);

      await press(demo.getByRole('button', { name: t.d3b, exact: true, pressed: false }), isMobile);
      await expect(demo.getByRole('button', { name: t.d3b, exact: true, pressed: true })).toBeVisible();
      await expect.poll(async () => (await shot()).orange, { message: 'the dots turn orange' }).toBeGreaterThan(0.1);

      await press(demo.getByRole('button', { name: t.d3b, exact: true }), isMobile);
      await expect(demo.getByRole('button', { name: t.d3b, exact: true, pressed: false })).toBeVisible();
      await expect.poll(async () => (await shot()).orange, { message: 'and back to black' }).toBeLessThan(0.02);
    });

    test('Flip grid re-sorts the tiles by name, type and year, shuffles and packs them', async ({ page, isMobile }) => {
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d4t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      const bar = demo.getByRole('group', { name: t.d4bar, exact: true });
      const sortButton = (name: string, pressed?: boolean) => bar.getByRole('button', { name, exact: true, pressed });
      const tiles = demo.getByText(oneOf(names));
      const order = async () => readingOrder(await waitForRest(tiles));
      await expect(tiles).toHaveCount(names.length);
      expect([...await order()].sort(), 'every project is on the grid once').toEqual([...names].sort());

      await press(sortButton(t.d4s3), isMobile);
      await expect(sortButton(t.d4s3, true)).toBeVisible();
      await expect(sortButton(t.d4s1, false)).toBeVisible();
      await expect.poll(order, { message: 'alphabetical' }).toEqual(byName);

      await press(sortButton(t.d4s2), isMobile);
      await expect(sortButton(t.d4s2, true)).toBeVisible();
      await expect(sortButton(t.d4s3, false)).toBeVisible();
      await expect.poll(async () => groupedByType(await order()), { message: 'grouped by type' }).toBe(true);

      await press(sortButton(t.d4s1), isMobile);
      await expect(sortButton(t.d4s1, true)).toBeVisible();
      await expect.poll(order, { message: 'newest first' }).toEqual(byYear);

      await expect(async () => {
        await press(demo.getByRole('button', { name: t.d4b, exact: true }), isMobile);
        const shuffled = await order();
        expect(shuffled, 'a new order').not.toEqual(byYear);
        expect([...shuffled].sort(), 'the same tiles').toEqual([...names].sort());
      }).toPass({ timeout: 15_000 });

      // dense: more columns and no names; pressed again, back to normal
      const pictures = labSel.tilePictures(demo);
      const normalColumns = columnCount(await waitForRest(pictures));
      await press(sortButton(t.d4s4), isMobile);
      await expect(sortButton(t.d4s4, true)).toBeVisible();
      await expect(tiles.filter({ visible: true })).toHaveCount(0);
      await expect.poll(async () => columnCount(await waitForRest(pictures)), { message: 'more columns' }).toBeGreaterThan(normalColumns);
      await press(sortButton(t.d4s4), isMobile);
      await expect(sortButton(t.d4s4, false)).toBeVisible();
      await expect(tiles.filter({ visible: true })).toHaveCount(names.length);
      await expect.poll(async () => columnCount(await waitForRest(pictures))).toBe(normalColumns);
    });

    test('Flip grid opens in the order of the pressed sort button', async ({ page }) => {
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d4t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      const bar = demo.getByRole('group', { name: t.d4bar, exact: true });
      const onLoad = readingOrder(await waitForRest(demo.getByText(oneOf(names))));
      if (await bar.getByRole('button', { name: t.d4s1, exact: true, pressed: true }).isVisible()) expect(onLoad, 'newest first').toEqual(byYear);
      if (await bar.getByRole('button', { name: t.d4s3, exact: true, pressed: true }).isVisible()) expect(onLoad, 'alphabetical').toEqual(byName);
      if (await bar.getByRole('button', { name: t.d4s2, exact: true, pressed: true }).isVisible()) expect(groupedByType(onLoad), 'grouped by type').toBe(true);
    });

    test('magnetic weight: letters near the cursor get heavier', async ({ page, isMobile }) => {
      test.skip(isMobile, 'touch screens have no hover: phones get the automatic wave (next test)');
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d5t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      await waitForIdle(page); // the variable font is in
      await expect(demo.getByText(t.d5h2, { exact: true })).toBeVisible();
      const letters = labSel.magnetLetters(demo);
      await expect(letters).toHaveCount([...t.d5p].length);
      await expect.poll(async () => Math.max(...await weightsOf(letters)), { message: 'light at rest' }).toBeLessThanOrEqual(260);

      const first = (await letters.first().boundingBox())!;
      await page.mouse.move(first.x + first.width / 2 - 20, first.y + first.height / 2, { steps: 5 });
      await expect.poll(async () => (await weightsOf(letters))[0], { message: 'the letter under the cursor gets heavy' }).toBeGreaterThan(700);
      const weights = await weightsOf(letters);
      expect(weights[weights.length - 1], 'the far end of the word stays light').toBeLessThan(400);
      expect((await letters.first().boundingBox())!.width, 'a heavier glyph is wider').toBeGreaterThan(first.width + 0.5);

      await page.mouse.move(1, 1);
      await expect.poll(async () => Math.max(...await weightsOf(letters)), { message: 'light again once the cursor leaves' }).toBeLessThanOrEqual(260);
    });

    test('magnetic weight: the wave runs by itself and pauses off screen', async ({ page, isMobile }) => {
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d5t);
      const letters = labSel.magnetLetters(demo);
      const wave = demo.getByRole('button', { name: t.d5b, exact: true });
      const animating = () => changesOverTime(page, () => weightsOf(letters));
      await bringIntoView(demo);
      await waitForLanding(demo);
      // phones start with the wave and hide the cursor hint; with a mouse the wave is a click away
      if (isMobile) await expect(demo.getByText(t.d5h2, { exact: true })).toBeHidden();
      else {
        // the card is on screen from the server HTML on; the button works once the demo's frame loop weighs the letters
        await expect(letters.first(), 'the demo is running').toHaveAttribute('style', /wght/);
        await press(wave, false);
      }
      await expect.poll(animating, { message: 'the wave rolls through the word' }).toBe(true);

      // «why the demos pause»: off screen the demo stops, back on screen it goes on
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await expect.poll(animating, { message: 'paused off screen' }).toBe(false);
      await bringIntoView(demo);
      await expect.poll(animating, { message: 'running again on screen' }).toBe(true);

      await press(wave, isMobile);
      await expect.poll(animating, { message: 'the wave stops' }).toBe(false);
      expect(Math.max(...await weightsOf(letters)), 'the word settles light').toBeLessThanOrEqual(260);
    });

    test('page-turn demo turns the pages with the scroll', async ({ page }) => {
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d6t);
      const stage = labSel.stage(demo);
      const pageNo = demo.getByText(/^\d+\/\d+$/);
      await bringIntoView(demo);
      await waitForLanding(demo);
      await waitForIdle(page); // the covers are in

      // below the screen the book waits on its first spread
      await placeTop(stage, 1.1);
      await expect(pageNo).toHaveText(/^1\/\d+$/);
      const spreads = Number((await pageNo.textContent())!.split('/')[1]);
      expect(spreads).toBeGreaterThan(1);

      // scrolling down turns the pages one by one, up to the last spread
      const vh = page.viewportSize()!.height, { height } = (await stage.boundingBox())!;
      const seen: number[] = [];
      // the card is pinned while its pages turn (1.6 screens of scroll, like the book on the home page)
      for (let y = 0; y < 1.1 * vh + height + 120 + LAB_PAGE_TURN_PIN * vh; y += 80) {
        await page.evaluate(() => window.scrollBy({ top: 80, behavior: 'instant' }));
        await nextFrames(page);
        seen.push(Number((await pageNo.textContent())!.split('/')[0]));
      }
      expect(seen, 'pages only turn forward').toEqual([...seen].sort((a, b) => a - b));
      expect([...new Set(seen)], 'every spread shows up').toEqual(Array.from({ length: spreads }, (_, i) => i + 1));
      await expect(pageNo).toHaveText(`${spreads}/${spreads}`);

      // scrolling back up closes the book again
      await placeTop(stage, 1.1);
      await expect(pageNo).toHaveText(`1/${spreads}`);

      // the turning is visible: the whole book on screen, low and then high, looks different
      const book = labSel.miniBook(demo);
      await placeTop(stage, (vh - height - 110) / vh);
      const low = await pixelsOf(page, await stillShot(book, { mask: [pageNo] }));
      const lowPage = await pageNo.textContent();
      await placeTop(stage, 110 / vh - LAB_PAGE_TURN_PIN); // through the whole pin: the card holds while its pages turn
      const high = await pixelsOf(page, await stillShot(book, { mask: [pageNo] }));
      expect(await pageNo.textContent(), 'a later spread').not.toBe(lowPage);
      expect(signatureDistance(low, high), 'the pages have turned').toBeGreaterThan(30);
    });

    test('ripples demo draws the photo with WebGL or shows the plain photo', async ({ page, isMobile }) => {
      await visit(page, locale, '/lab');
      const demo = labSel.demo(page, t.d7t);
      await bringIntoView(demo);
      await waitForLanding(demo);
      await waitForIdle(page);
      const stage = labSel.stage(demo);
      const fallback = demo.getByRole('img', { name: t.d7alt, exact: true });

      if (await fallback.isVisible()) {
        test.info().annotations.push({ type: 'webgl', description: 'not available: the plain photo is shown' });
        await expect(demo.getByText(t.d7nogl, { exact: true })).toBeVisible();
        await expect.poll(() => fallback.evaluate(isLoaded), { message: 'the photo loads' }).toBe(true);
        return;
      }
      test.info().annotations.push({ type: 'webgl', description: 'available: the photo is drawn on a WebGL canvas' });
      const canvas = labSel.canvas(demo);
      await expect(canvas).toBeVisible();
      expect(await canvas.evaluate((c: HTMLCanvasElement) => c.getContext('webgl') !== null), 'a WebGL canvas').toBe(true);
      await expect(demo.getByText(t.d7h2, { exact: true })).toBeVisible();

      const shot = async () => pixelsOf(page, await stage.screenshot({ scale: 'css' }));
      await expect.poll(async () => (await shot()).colours, { message: 'a photo, not a flat fill' }).toBeGreaterThan(100);
      const photo = await shot();
      expect(photo.black, 'not a black box').toBeLessThan(0.5);

      await press(demo.getByRole('button', { name: t.d7b, exact: true }), isMobile);
      await expect.poll(async () => signatureDistance(photo, await shot()), { message: 'another photo' }).toBeGreaterThan(60);
    });

    test('nerd cat explains the pauses and the P.S. hints at the egg', async ({ page }) => {
      await visit(page, locale, '/lab');
      const nerd = page.getByRole('complementary', { name: t.nerdT, exact: true });
      await bringIntoView(nerd);
      await expect(nerd.getByRole('heading', { name: t.nerdT, exact: true })).toBeVisible();
      await expect(nerd.getByText(t.nerdP, { exact: true })).toBeVisible();
      const egg = nerd.getByText(t.egg, { exact: true });
      const cat = nerd.getByRole('img', { name: t.nerdAlt, exact: true });
      await expect(egg).toBeVisible();
      await expect(egg).toHaveText(/^P\.S\./);
      await expect(cat).toBeVisible();
      await expect.poll(() => cat.evaluate(isLoaded), { message: 'the cat picture loads' }).toBe(true);
      await expect(nerd.getByText(t.nerdCap, { exact: true })).toBeVisible();

      // serious mode hides the cat and the egg hint; the explanation stays
      await setCats(page, 'off');
      await expect(cat).toBeHidden();
      await expect(egg).toBeHidden();
      await expect(nerd.getByText(t.nerdP, { exact: true })).toBeVisible();
      await setCats(page, 'on');
      await expect(cat).toBeVisible();
      await expect(egg).toBeVisible();
    });

    test('leaving the lab and coming back leaves no errors behind', async ({ page }) => {
      await visit(page, locale, '/lab');
      const { labels } = confetti(page, locale);
      await startEveryDemo(page, locale);
      await expect.poll(() => labels.count()).toBeGreaterThan(0);
      const firstDrop = await labels.count();
      const footer = page.getByRole('contentinfo');

      // out through the call to action, back with the browser's Back button
      await page.getByRole('link', { name: t.oBtn, exact: true }).click();
      await expect(page).toHaveURL(url => url.pathname === path(locale, '/contact'));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(url => url.pathname === path(locale, '/lab'));
      await startEveryDemo(page, locale);
      await expect(labels, 'a fresh pile, nothing left from the first visit').toHaveCount(firstDrop);

      // out and back through the footer links
      await footer.getByRole('link', { name: common.navHome, exact: true }).click();
      await expect(page).toHaveURL(url => url.pathname === path(locale, '/'));
      await footer.getByRole('link', { name: common.navLab, exact: true }).click();
      await expect(page).toHaveURL(url => url.pathname === path(locale, '/lab'));
      await startEveryDemo(page, locale);
      await expect(labels, 'a fresh pile again').toHaveCount(firstDrop);
      await waitForIdle(page); // late errors from the torn-down demos still count
    });
  });
}

test.describe('lab with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  const locale = DEFAULT_LOCALE;
  const t = MESSAGES[locale].lab;

  test('demos hold still but stay readable', async ({ page, isMobile }) => {
    await visit(page, locale, '/lab');
    // the cards are on the board at once, no paste-in
    for (const title of demoTitles(locale)) await expect(labSel.demo(page, title)).toHaveCSS('opacity', '1');

    // label confetti: a still row of labels, no physics and no cat button
    const { demo, stage, labels, addCat, clear } = confetti(page, locale);
    await bringIntoView(demo);
    await expect.poll(() => labels.count()).toBeGreaterThan(0);
    for (const label of await labels.all()) await expect(label).toBeVisible();
    expect(await changesOverTime(page, () => layoutOf(labels)), 'labels do not fall').toBe(false);
    await expect(addCat).toBeHidden();
    // «Прибрати» has an end state, so it applies it at once: a fresh, still handful instead of the row
    const pile = await labels.allTextContents();
    await press(clear, isMobile);
    for (const text of pile) await expect(stage.getByText(text, { exact: true }), `«${text}» is cleared`).toHaveCount(0);
    await expect.poll(() => labels.count(), { message: 'a fresh handful' }).toBeGreaterThan(0);
    expect(await labels.count()).toBeLessThan(pile.length);
    expect(await changesOverTime(page, () => layoutOf(labels)), 'the fresh labels do not fall').toBe(false);

    // runaway letters stay put: «Розсипати» is pure motion, so it is not offered, and a click or tap moves nothing
    const d1 = labSel.demo(page, t.d1t);
    const letters = labSel.cutLetters(d1);
    await bringIntoView(d1);
    await expect(d1.getByRole('button', { name: t.d1b, exact: true }), 'no scatter button').toBeHidden();
    const home = await layoutOf(letters);
    await press(labSel.stage(d1), isMobile);
    expect(await changesOverTime(page, () => layoutOf(letters)), 'letters do not fly').toBe(false);
    expect(maxShift(home, await layoutOf(letters))).toBeLessThan(1);

    // magnetic weight: one bold weight, no wave and no wave button (pure motion)
    const d5 = labSel.demo(page, t.d5t);
    const magnet = labSel.magnetLetters(d5);
    await bringIntoView(d5);
    await expect(d5.getByRole('button', { name: t.d5b, exact: true }), 'no wave button').toBeHidden();
    const weights = await weightsOf(magnet);
    expect(new Set(weights).size, 'every letter has the same weight').toBe(1);
    expect(weights[0], 'bold').toBeGreaterThan(600);
    expect(await changesOverTime(page, () => weightsOf(magnet)), 'no wave').toBe(false);

    // page turn: no scrub, the book stays on its first spread
    const d6 = labSel.demo(page, t.d6t);
    const pageNo = d6.getByText(/^\d+\/\d+$/);
    await placeTop(labSel.stage(d6), 1.1);
    const first = await pageNo.textContent();
    for (const at of [0.5, 0.1, -0.5]) {
      await placeTop(labSel.stage(d6), at);
      await expect(pageNo).toHaveText(first!);
    }
  });

  test('with reduced motion no demo offers a button that does nothing', async ({ page, isMobile }) => {
    await visit(page, locale, '/lab');
    // the demos are set up (the still row of labels is on the board), so a pure-motion button is already hidden
    await expect.poll(() => confetti(page, locale).labels.count(), { message: 'the demos are set up' }).toBeGreaterThan(0);
    for (const [title, name] of [[t.d1t, t.d1b], [t.d2t, t.d2b], [t.d5t, t.d5b]]) {
      const demo = labSel.demo(page, title);
      const button = demo.getByRole('button', { name, exact: true });
      if (!await button.isVisible() || await button.isDisabled()) continue; // not offered: fine
      await bringIntoView(demo);
      const stage = labSel.stage(demo);
      const before = await stillShot(stage);
      await press(button, isMobile);
      expect.soft((await stillShot(stage)).equals(before), `«${name}» changes the demo`).toBe(false);
    }
  });
});
