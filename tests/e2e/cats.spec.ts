/* Cats (design/prototype/SPEC.md «Меми»): memes only as reactions and easter eggs,
   all behind the «котики» switch in the footer, never on the CV. Judged by what a visitor sees and gets:
   pictures, texts, toasts, the cat shower, the clipboard. Expected values come from messages/*.json,
   src/constants (meme ids, shower size and length, Konami code) and src/config (contacts).
   Every test also passes the console guard of the `page` fixture. */
import {
  test, expect as baseExpect, LOCALES, MESSAGES, layoutBox, path, sel, setCats, visit, waitForIdle, type Locale,
  showPrefs,
} from './support/fixtures';
import { CONTACTS } from '@/config';
import { MEME, RAIN_MS, RAIN_POOL } from '@/constants';
import {
  catsSel, clipboardText, holdScripts, pressCatsSwitch, pressKonami, showerNow, showerSize, tapQuickly, toastNow,
  typeKeys, visibleCats, watchMemeRequests,
} from './support/cats.helpers';

/* These tests wait for real time on the page: toasts live 2.5–4 s and queue up, toasts and cats move with
   animation frames, a shower lasts RAIN_MS. On a busy machine the mobile emulation (DPR 3) can go seconds
   without a frame, so the limits are generous; they only cost time when something is really wrong. */
test.describe.configure({ timeout: 90_000 });
const expect = baseExpect.configure({ timeout: 10_000 });
/** A toast queued behind the one on screen. */
const QUEUED = { timeout: 30_000 };
/** Pictures loading, cats falling or fading out, client-side navigation. */
const SLOW = { timeout: 30_000 };

/** The contact line with an @ is the email. */
const EMAIL = CONTACTS.find(c => c.value.includes('@'))!.value;

/** The word /lab tells visitors to type for the easter egg: «кіт» in Ukrainian, “cat” in English. */
function hintedWord(locale: Locale): string {
  const word = /[«“](.+?)[»”]/.exec(MESSAGES[locale].lab.egg)?.[1];
  if (!word) throw new Error(`no quoted word in MESSAGES.${locale}.lab.egg`);
  return word;
}

/** Brief form texts as /contact shows them (the full brief overrides the short one). */
const briefTexts = (locale: Locale) => ({ ...MESSAGES[locale].form, ...MESSAGES[locale].formFull });

/* ---------- the switch ---------- */

test.describe('cats switch', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale];

    test(`hides the memes behind a placeholder and brings them back, with a toast each way (${locale})`, async ({ page }) => {
      await visit(page, locale, '/about');
      const meme = page.getByAltText(t.about.memeAlt, { exact: true });
      const cardLines = [t.about.phTop, t.about.phBig, t.about.phBot];
      const placeholder = cardLines.map(text => page.getByText(text, { exact: true }));
      await expect(sel.catsToggle(page, true)).toHaveText(t.common.memesOn);
      // named by what it shows (the locator), with the longer explanation as its description
      await expect(sel.catsToggle(page, true)).toHaveAccessibleDescription(t.common.memesLabel);
      await expect(meme).toBeVisible();
      for (const line of placeholder) await expect(line).toBeHidden();
      const memeBox = await layoutBox(page.getByRole('figure').filter({ has: meme }));

      // off with the mouse (on a busy machine the page may need a while to hold still for the click)…
      await waitForIdle(page);
      await sel.catsToggle(page).click({ timeout: 30_000 });
      await expect(sel.catsToggle(page, false)).toBeVisible();
      await expect.poll(() => toastNow(page)).toEqual({ text: t.common.catsSerious, picture: null });
      await expect(sel.catsToggle(page, false)).toHaveText(t.common.memesOff);
      await expect(meme).toBeHidden();
      for (const line of placeholder) await expect(line).toBeVisible();
      await expect.poll(() => visibleCats(page)).toEqual([]);
      // the placeholder takes the meme's place: same spot, about the same size, so nothing jumps
      const box = await layoutBox(sel.aboutPlaceholder(page, cardLines));
      const centre = (b: typeof box) => [b.x + b.width / 2, b.y + b.height / 2];
      centre(box).forEach((c, i) => expect(Math.abs(c - centre(memeBox)[i]), 'placeholder centre vs meme centre, px').toBeLessThanOrEqual(12));
      expect(Math.abs(box.width / memeBox.width - 1), 'placeholder width vs meme width').toBeLessThanOrEqual(0.05);
      expect(Math.abs(box.height / memeBox.height - 1), 'placeholder height vs meme height').toBeLessThanOrEqual(0.05);

      // …and back on from the keyboard
      await pressCatsSwitch(page, 'on');
      await expect.poll(() => toastNow(page), QUEUED).toEqual({ text: t.common.catsBack, picture: { cat: MEME.catsBack, loaded: true } });
      await expect(sel.catsToggle(page, true)).toHaveText(t.common.memesOn);
      await expect(meme).toBeVisible();
      for (const line of placeholder) await expect(line).toBeHidden();
    });
  }

  test('on the 404 page the cut-out «404» stands in for the meme', async ({ page }) => {
    const t = MESSAGES.en;
    await setCats(page, 'off', { via: 'storage' });
    await visit(page, 'en', '/oops', { status: 404 });
    await expect(page.getByRole('heading', { level: 1 })).toContainText(t.notFound.hA);
    const meme = page.getByAltText(t.notFound.memeAlt, { exact: true });
    await expect(meme).toBeAttached();
    await expect(meme).toBeHidden();
    await expect(sel.cutout404(page)).toBeVisible();

    await pressCatsSwitch(page, 'on');
    await expect(meme).toBeVisible();
    await expect(sel.cutout404(page)).toBeHidden();
    await expect.poll(() => toastNow(page)).toEqual({ text: t.common.catsBack, picture: { cat: MEME.catsBack, loaded: true } });
  });

  test('on /lab the nerd cat, the easter-egg hint and «+ cat» follow the switch', async ({ page }) => {
    const t = MESSAGES.uk;
    await setCats(page, 'off', { via: 'storage' });
    await visit(page, 'uk', '/lab');
    await expect(page.getByRole('heading', { name: t.lab.nerdT })).toBeVisible();
    const nerd = page.getByAltText(t.lab.nerdAlt, { exact: true });
    const hint = page.getByText(t.lab.egg, { exact: true });
    const addCat = page.getByRole('button', { name: t.lab.d2c, exact: true });
    await expect(nerd).toBeAttached();
    await expect(hint).toBeAttached();
    for (const item of [nerd, hint, addCat]) await expect(item).toBeHidden();

    await pressCatsSwitch(page, 'on');
    for (const item of [nerd, hint, addCat]) await expect(item).toBeVisible();
  });
});

/* ---------- remembering the choice ---------- */

test.describe('the cats choice is remembered', () => {
  test('across reload, navigation and a language switch', async ({ page }) => {
    const uk = MESSAGES.uk, en = MESSAGES.en;
    await visit(page, 'uk', '/about');
    await pressCatsSwitch(page, 'off');

    await page.reload();
    await expect(page.getByText(uk.about.phBig, { exact: true })).toBeVisible();
    await expect(page.getByAltText(uk.about.memeAlt, { exact: true })).toBeHidden();
    await waitForIdle(page);
    await expect(sel.catsToggle(page, false)).toHaveText(uk.common.memesOff);

    // a link inside the site
    await page.getByRole('contentinfo').getByRole('link', { name: uk.common.navLab, exact: true }).click();
    await expect(page).toHaveURL(path('uk', '/lab'), SLOW);
    await expect(page.getByRole('heading', { name: uk.lab.nerdT })).toBeVisible(SLOW);
    await expect(page.getByAltText(uk.lab.nerdAlt, { exact: true })).toBeHidden();
    await expect(sel.catsToggle(page, false)).toHaveText(uk.common.memesOff);

    // the language switch (on a phone it waits in the menu)
    await showPrefs(page);
    await sel.langSwitch(page).getByRole('link', { name: 'ENG' }).click();
    await expect(page).toHaveURL(path('en', '/lab'), SLOW);
    await expect(page.getByRole('heading', { name: en.lab.nerdT })).toBeVisible(SLOW);
    await expect(page.getByAltText(en.lab.nerdAlt, { exact: true })).toBeHidden();
    await expect(sel.catsToggle(page, false)).toHaveText(en.common.memesOff);

    // a fresh visit
    await visit(page, 'en', '/about');
    await expect(page.getByText(en.about.phBig, { exact: true })).toBeVisible();
    await expect(page.getByAltText(en.about.memeAlt, { exact: true })).toBeHidden();

    // and the way back
    await pressCatsSwitch(page, 'on');
    await page.reload();
    await expect(page.getByAltText(en.about.memeAlt, { exact: true })).toBeVisible();
    await expect(page.getByText(en.about.phBig, { exact: true })).toBeHidden();
    await waitForIdle(page);
    await expect(sel.catsToggle(page, true)).toHaveText(en.common.memesOn);
  });

  test('from the first paint: no cat flashes before the scripts run', async ({ page }) => {
    const t = MESSAGES.uk;
    await setCats(page, 'off', { via: 'storage' });
    const release = await holdScripts(page);
    try {
      const response = await page.goto(path('uk', '/about'), { waitUntil: 'domcontentloaded' });
      expect(response?.status()).toBe(200);
      // only the server HTML, the CSS and the inline head script are in play here
      await expect(page.getByText(t.about.phBig, { exact: true })).toBeVisible();
      await expect(page.getByAltText(t.about.memeAlt, { exact: true })).toBeHidden();
    } finally {
      release();
    }
    await waitForIdle(page);
    await expect(sel.catsToggle(page, false)).toHaveText(t.common.memesOff);
    await expect(page.getByAltText(t.about.memeAlt, { exact: true })).toBeHidden();
  });

  test('the switch itself shows the remembered state before the scripts run', async ({ page }) => {
    const t = MESSAGES.uk;
    await setCats(page, 'off', { via: 'storage' });
    const release = await holdScripts(page);
    try {
      await page.goto(path('uk', '/about'), { waitUntil: 'domcontentloaded' });
      await expect(page.getByText(t.about.phBig, { exact: true })).toBeVisible(); // the page is already in serious mode
      await expect(sel.catsToggle(page), 'switch state before hydration').toHaveAttribute('aria-pressed', 'false', { timeout: 2_000 });
      await expect(sel.catsToggle(page), 'switch label before hydration').toHaveText(t.common.memesOff, { timeout: 2_000 });
    } finally {
      release();
    }
  });

  test('in every open tab', async ({ page, context }) => {
    const t = MESSAGES.uk;
    await visit(page, 'uk', '/about');
    const other = await context.newPage(); // not guarded by the fixture: collect its errors here
    const otherErrors: string[] = [];
    other.on('console', msg => { if (msg.type() === 'error') otherErrors.push(msg.text()); });
    other.on('pageerror', err => otherErrors.push(err.message));
    await other.goto(path('uk', '/lab'));
    await other.waitForLoadState('load');
    const nerd = other.getByAltText(t.lab.nerdAlt, { exact: true });
    await expect(nerd).toBeVisible();

    await pressCatsSwitch(page, 'off');
    await expect(sel.catsToggle(other, false)).toHaveText(t.common.memesOff);
    await expect(nerd).toBeHidden();

    await pressCatsSwitch(page, 'on');
    await expect(sel.catsToggle(other, true)).toHaveText(t.common.memesOn);
    await expect(nerd).toBeVisible();
    await other.close();
    expect(otherErrors, 'console errors in the second tab').toEqual([]);
  });
});

/* ---------- copy buttons ---------- */

test.describe('copy buttons on /contact', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  for (const locale of LOCALES) {
    const t = MESSAGES[locale];

    test(`copy the email with a cat toast, and every other contact as well (${locale})`, async ({ page }) => {
      await visit(page, locale, '/contact');
      await waitForIdle(page);
      const main = page.getByRole('main');

      await catsSel.copyButton(main, EMAIL, t.common.copy).click();
      await expect(catsSel.copyButton(main, EMAIL, t.common.copied)).toBeVisible();
      await expect.poll(() => clipboardText(page)).toBe(EMAIL);
      await expect.poll(() => toastNow(page)).toEqual({ text: t.common.copyOk, picture: { cat: MEME.copied, loaded: true } });
      await expect(catsSel.copyButton(main, EMAIL, t.common.copy), 'the button label comes back').toBeVisible();

      for (const { value } of CONTACTS.filter(c => c.value !== EMAIL)) {
        await catsSel.copyButton(main, value, t.common.copy).click();
        await expect.poll(() => clipboardText(page), { message: `copy ${value}` }).toBe(value);
      }
    });
  }

  test('when the browser refuses, the text is selected and the toast says how to copy it', async ({ page }) => {
    const t = MESSAGES.uk;
    await page.addInitScript(() => {
      Object.defineProperty(navigator.clipboard, 'writeText', {
        configurable: true, value: () => Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError')),
      });
    });
    await visit(page, 'uk', '/contact');
    await waitForIdle(page);
    const main = page.getByRole('main');

    await catsSel.copyButton(main, EMAIL, t.common.copy).click();
    await expect.poll(() => toastNow(page)).toEqual({ text: t.common.copyFail, picture: null });
    await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe(EMAIL);
    await expect(catsSel.copyButton(main, EMAIL, t.common.copied)).toBeHidden();
  });
});

/* ---------- the cat shower ---------- */

test.describe('cat shower', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale];
    const word = hintedWord(locale);

    test(`typing «${word}» drops a shower of different cats, Esc tidies up (${locale})`, async ({ page }) => {
      await visit(page, locale, '/');
      await waitForIdle(page);
      // (polls: on a slow load the «loading» cat may still be fading out)
      await expect.poll(() => visibleCats(page), { message: 'no memes on the home page until the visitor asks' }).toEqual([]);
      const size = await showerSize(page);

      await typeKeys(page, word);
      await expect(sel.catRain(page)).toHaveCount(size);
      const { cats } = await showerNow(page);
      expect(new Set(cats).size, `${size} different cats: ${cats.join(', ')}`).toBe(size);
      for (const cat of cats) expect(RAIN_POOL).toContain(cat);
      await expect.poll(() => toastNow(page)).toEqual({ text: t.common.eggToast, picture: null });
      await expect.poll(async () => (await showerNow(page)).loaded, { message: 'every cat picture loads', ...SLOW }).toBe(size);
      for (const cat of await sel.catRain(page).all()) await expect(cat, 'cats fall into view').toBeInViewport(SLOW);

      await page.keyboard.press('Escape');
      await expect(sel.catRain(page)).toHaveCount(0);
      await expect.poll(() => visibleCats(page)).toEqual([]);
    });
  }

  test('one shower at a time: the Konami code adds nothing while it rains and starts a fresh one after Esc', async ({ page }) => {
    await visit(page, 'en', '/');
    await waitForIdle(page);
    const size = await showerSize(page);
    await typeKeys(page, 'cat');
    await expect(sel.catRain(page)).toHaveCount(size);

    await pressKonami(page);
    await typeKeys(page, 'cat');
    await waitForIdle(page); // room for a second shower to show up, if it were going to
    await expect(sel.catRain(page)).toHaveCount(size);

    await page.keyboard.press('Escape');
    await expect(sel.catRain(page)).toHaveCount(0);
    await pressKonami(page);
    await expect(sel.catRain(page)).toHaveCount(size);
  });

  test('it tidies itself up after a while', async ({ page }) => {
    test.slow(); // waits out a whole shower
    await visit(page, 'uk', '/');
    await waitForIdle(page);
    const typed = Date.now();
    await typeKeys(page, 'cat');
    await expect(sel.catRain(page)).toHaveCount(await showerSize(page));
    await expect(sel.catRain(page)).toHaveCount(0, { timeout: RAIN_MS + 30_000 });
    expect(Date.now() - typed, 'the shower lasts its full time').toBeGreaterThanOrEqual(RAIN_MS);
  });

  test('switching the cats off ends it at once', async ({ page }) => {
    await visit(page, 'uk', '/');
    await waitForIdle(page);
    await typeKeys(page, 'кіт');
    await expect(sel.catRain(page)).toHaveCount(await showerSize(page));
    // falling cats can cover the switch, so use it from the keyboard
    await sel.catsToggle(page).press('Enter');
    await expect(sel.catsToggle(page, false)).toBeVisible();
    await expect(sel.catRain(page)).toHaveCount(0);
    await expect.poll(() => visibleCats(page)).toEqual([]);
  });

  test('typing the word in a form field does not drop it', async ({ page }) => {
    const f = briefTexts('uk');
    await visit(page, 'uk', '/contact');
    await waitForIdle(page);
    const main = page.getByRole('main');
    const fields = [
      [main.getByRole('textbox', { name: f.fName, exact: true }), 'cat'],
      [main.getByRole('textbox', { name: f.fMail, exact: true }), 'cat'],
      [main.getByRole('textbox', { name: f.fMsg, exact: true }), 'кіт'],
    ] as const;
    for (const [field, word] of fields) {
      await field.click();
      await typeKeys(page, word);
      await expect(field).toHaveValue(word);
    }
    await waitForIdle(page);
    await expect(sel.catRain(page)).toHaveCount(0);
    await expect(sel.toast(page)).toBeHidden();

    // the same word outside the fields does
    await fields[2][0].blur();
    await typeKeys(page, 'кіт');
    await expect(sel.catRain(page)).toHaveCount(await showerSize(page));
  });

  test('the CV stays serious: no shower and no cat picture, even with cats switched on', async ({ page }) => {
    const t = MESSAGES.en;
    await visit(page, 'en', '/cv');
    await waitForIdle(page);
    await typeKeys(page, 'cat');
    await typeKeys(page, 'кіт');
    await pressKonami(page);
    await waitForIdle(page);
    await expect(sel.catRain(page)).toHaveCount(0);
    await expect(sel.toast(page)).toBeHidden();

    await pressCatsSwitch(page, 'off');
    await expect.poll(() => toastNow(page)).toEqual({ text: t.common.catsSerious, picture: null });
    await pressCatsSwitch(page, 'on');
    await expect.poll(() => toastNow(page), QUEUED).toEqual({ text: t.common.catsBack, picture: null });
    await expect.poll(() => visibleCats(page)).toEqual([]);

    // leaving the CV brings the easter egg back
    await page.getByRole('contentinfo').getByRole('link', { name: t.common.navHome, exact: true }).click();
    await expect(page).toHaveURL(path('en', '/'), SLOW);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible(SLOW);
    await waitForIdle(page);
    await typeKeys(page, 'cat');
    await expect(sel.catRain(page)).toHaveCount(await showerSize(page));
  });

  test('a triple tap on the logo drops it on a touch screen', async ({ page, hasTouch }) => {
    test.skip(!hasTouch, 'touch screens only: with a mouse the logo is a plain link home');
    const t = MESSAGES.uk;
    await visit(page, 'uk', '/about');
    await waitForIdle(page);
    const logo = page.getByRole('banner').getByRole('link', { name: t.common.logo });
    await logo.tap({ trial: true }); // waits until the header has slid in and the logo can take a tap
    const box = await logo.boundingBox();
    expect(box, 'the logo is on screen').not.toBeNull();
    // three quick taps, sent the way a finger sends them: the site only counts taps less than 380 ms apart
    await tapQuickly(page, { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }, 3);
    await expect(sel.catRain(page)).toHaveCount(await showerSize(page));
    await expect.poll(() => toastNow(page)).toEqual({ text: t.common.eggToast, picture: null });
    await expect(page, 'the taps do not navigate').toHaveURL(path('uk', '/about'));
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('the easter egg is one cat in a toast instead of the shower', async ({ page }) => {
      const t = MESSAGES.uk;
      await visit(page, 'uk', '/');
      await waitForIdle(page);
      await typeKeys(page, 'кіт');
      await expect.poll(() => toastNow(page)).toEqual({ text: t.common.eggReduce, picture: { cat: MEME.rainReduced, loaded: true } });
      await expect(sel.catRain(page)).toHaveCount(0);
      await expect.poll(() => visibleCats(page), { message: 'exactly one cat on screen' }).toEqual([MEME.rainReduced]);
    });

    test('with cats off it stays silent', async ({ page }) => {
      await setCats(page, 'off', { via: 'storage' });
      await visit(page, 'en', '/');
      await waitForIdle(page);
      await typeKeys(page, 'cat');
      await waitForIdle(page);
      await expect(sel.toast(page)).toBeHidden();
      await expect(sel.catRain(page)).toHaveCount(0);
    });
  });
});

/* ---------- network toasts ---------- */

test.describe('network toasts', () => {
  /* The corgi of the offline toast cannot load once the connection is gone, so the site fetches it ahead: only after
     the page has loaded (it never competes with the first-load requests). These tests go offline once it is in, as a
     visitor would after a moment on the page; a picture that fails to load fails the test through the console guard. */
  const FETCHED_AHEAD = [{ afterLoad: true, finished: true }];

  for (const locale of LOCALES) {
    const t = MESSAGES[locale];

    test(`going offline and back online gets a toast each way (${locale})`, async ({ page, context }) => {
      const corgi = watchMemeRequests(page, MEME.offline);
      await visit(page, locale, '/');
      await waitForIdle(page);
      await expect.poll(corgi, { message: 'the offline corgi is fetched ahead, after the page has loaded' }).toEqual(FETCHED_AHEAD);
      await context.setOffline(true);
      await expect.poll(async () => (await toastNow(page))?.text).toBe(t.common.offline);
      await context.setOffline(false);
      await expect.poll(() => toastNow(page), QUEUED).toEqual({ text: t.common.online, picture: null });
      expect(corgi(), 'fetched once: back online it is already there').toEqual(FETCHED_AHEAD);
    });
  }

  test('the offline toast shows its corgi', async ({ page, context }) => {
    const t = MESSAGES.uk;
    const corgi = watchMemeRequests(page, MEME.offline);
    await visit(page, 'uk', '/');
    await waitForIdle(page);
    await expect.poll(corgi, { message: 'the offline corgi is fetched ahead, after the page has loaded' }).toEqual(FETCHED_AHEAD);
    await context.setOffline(true);
    await expect.poll(() => toastNow(page), { timeout: 3_000 }).toEqual({ text: t.common.offline, picture: { cat: MEME.offline, loaded: true } });
  });
});

/* ---------- serious mode ---------- */

test.describe('with cats switched off', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
  test.beforeEach(async ({ page }) => { await setCats(page, 'off', { via: 'storage' }); });

  test('no reaction on the home page shows a cat: words, Konami code, network toasts', async ({ page, context }) => {
    const t = MESSAGES.uk;
    const corgi = watchMemeRequests(page, MEME.offline);
    await visit(page, 'uk', '/');
    await waitForIdle(page);
    await expect(sel.catsToggle(page, false)).toHaveText(t.common.memesOff);
    await typeKeys(page, 'cat');
    await typeKeys(page, 'кіт');
    await pressKonami(page);
    await waitForIdle(page);
    await expect(sel.catRain(page)).toHaveCount(0);
    await expect(sel.toast(page)).toBeHidden();

    await context.setOffline(true);
    await expect.poll(() => toastNow(page)).toEqual({ text: t.common.offline, picture: null });
    await context.setOffline(false);
    await expect.poll(() => toastNow(page), QUEUED).toEqual({ text: t.common.online, picture: null });
    await expect.poll(() => visibleCats(page)).toEqual([]);
    expect(corgi(), 'the offline corgi is never fetched ahead with the cats off').toEqual([]);
  });

  test('copying still works, the toast comes without the cat', async ({ page }) => {
    const t = MESSAGES.en;
    await visit(page, 'en', '/contact');
    await waitForIdle(page);
    await catsSel.copyButton(page.getByRole('main'), EMAIL, t.common.copy).click();
    await expect.poll(() => clipboardText(page)).toBe(EMAIL);
    await expect.poll(() => toastNow(page)).toEqual({ text: t.common.copyOk, picture: null });
    await expect.poll(() => visibleCats(page)).toEqual([]);
  });

  test('the brief form scolds and thanks without a cat', async ({ page }) => {
    const f = briefTexts('uk');
    await visit(page, 'uk', '/contact');
    await waitForIdle(page);
    const main = page.getByRole('main');
    const send = main.getByRole('button', { name: f.fSend, exact: true });

    await send.click();
    await expect(main.getByText(f.errName, { exact: true })).toBeVisible();
    const errorCat = page.getByAltText(f.errAlt, { exact: true });
    await expect(errorCat).toBeAttached();
    await expect(errorCat).toBeHidden();

    await main.getByRole('textbox', { name: f.fName, exact: true }).fill('Олена');
    await main.getByRole('textbox', { name: f.fMail, exact: true }).fill('olena@example.com');
    await main.getByRole('textbox', { name: f.fMsg, exact: true }).fill('Потрібен швидкий сайт для кав’ярні на Подолі.');
    await send.click();
    const thanks = page.getByRole('dialog', { name: f.fDone });
    await expect(thanks).toBeVisible();
    const kitten = thanks.getByAltText(f.okAlt, { exact: true });
    await expect(kitten).toBeAttached();
    await expect(kitten).toBeHidden();
    await expect.poll(() => visibleCats(page)).toEqual([]);
  });
});
