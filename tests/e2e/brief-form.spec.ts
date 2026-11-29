import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Locator, Page, Request, Response } from '@playwright/test';
import { BRIEF_API, BRIEF_LIMITS, BRIEF_MIN_FILL_MS, ERROR_CAT_STAGES, MEME, MEMES_PATH } from '@/constants';
import {
  test, expect as baseExpect, LOCALES, allowConsole, failedResource, reducedMotion, sel, setCats, visit, visitorIp, waitForIdle, type Locale,
} from './support/fixtures';
import {
  FIELD_ERROR, FIELD_NAME, FIELDS, FORM_PLACES, briefForm, fillIn, isModal, pictureLoaded, plural, scrollTop, seenOpacity, settled, shownPicture,
  spamCheck, tabIcons, tryToScroll, type BriefForm, type Field, type FormPlace,
} from './support/brief-form.page';
import { briefBody, forgedPayload, messagesWith, postBrief, solvedPayload, waitOutFillTime } from './support/brief-api';
import { TELEGRAM_DOWN, TEST_SECRETS } from './support/brief-env';

/* The brief form on the home page (#contact) and on /contact, in both languages (regression list:
   «анкета зі стадіями й модалкою»). It checks the fields by the server's own rules, slaps on an error cat that
   escalates with failed tries, solves an ALTCHA proof of work, POSTs to /api/brief and, once the server confirms
   delivery to Telegram (here a local mock, tests/e2e/support/mock-telegram.mjs), stamps «ПРИЙНЯТО» and opens a
   thank-you card. The endpoint itself is attacked directly at the end of the file.
   Every test also fails on any console error or uncaught page error (the `page` fixture). */

/* Generous waits: with the suite running in parallel a busy machine can freeze a page's frames for
   seconds, and the card opens only after the stamp animation. Waiting longer costs nothing when all is well. */
const expect = baseExpect.configure({ timeout: 15_000 });
test.describe.configure({ timeout: 90_000 }); // the home page is heavy and the escalation test submits eight times

/** A visitor with a valid brief, per site language. */
const VISITOR: Record<Locale, Record<Field, string>> = {
  uk: { name: 'Олена Коваль', email: 'olena.koval@example.com', msg: 'Потрібен лендинг для пекарні до весни, з меню й мапою.' },
  en: { name: 'Olena Koval', email: 'olena.koval@example.com', msg: 'I need a landing page for a bakery by spring, with a menu and a map.' },
};
/** The same brief with a tag of its own in the message: the way to find it in the mock Telegram. */
const tagged = (v: Record<Field, string>, tag = `e2e-${randomUUID()}`) => ({ ...v, msg: `${v.msg} #${tag}`, tag });
/** The path the brief names in its Telegram message. */
const pathOf = (place: FormPlace, locale: Locale) => `${locale === 'en' ? '/en' : ''}${place === 'contact' ? '/contact' : ''}` || '/';

/** Spec: after 1–2 failed tries the first cat, after 3–4 the second, from the 5th the third (pictures and texts: ERROR_CAT_STAGES). */
const STAGE_AFTER_TRY = [0, 0, 1, 1, 2] as const;
type Stage = (typeof ERROR_CAT_STAGES)[number];

/** The kitten on the thank-you card. */
const THANKS_PICTURE = `${MEMES_PATH}/${MEME.thanks}.jpg`;

/** How long something that must not happen gets to happen anyway (a valid send stamps at once and opens the card in ~1 s). */
const NOTHING_HAPPENS_MS = 1_500;
/** Smooth scrolling (Lenis) visibly moves the page well within this time. */
const SCROLL_SETTLE_MS = 700;

/* ---------- steps ---------- */

/** Tap on touch devices, click elsewhere: the way a visitor presses a button. */
const press = (target: Locator, touch: boolean) => (touch ? target.tap() : target.click());

async function fillBrief(form: BriefForm, data: Partial<Record<Field, string>>) {
  for (const k of FIELDS) if (data[k] !== undefined) await form.field[k].fill(data[k]);
}

/** Inline errors: shown, announced (aria-describedby) and flagged (aria-invalid) on exactly the `invalid` fields. */
async function expectFieldErrors(form: BriefForm, invalid: readonly Field[]) {
  for (const k of FIELDS) {
    const message = form.t[FIELD_ERROR[k]];
    if (invalid.includes(k)) {
      await expect(form.text(message), `error under «${k}»`).toBeVisible();
      await expect(form.field[k]).toHaveAttribute('aria-invalid', 'true');
      await expect(form.field[k]).toHaveAccessibleDescription(message);
    } else {
      await expect(form.text(message), `no error under «${k}»`).toBeHidden();
      await expect(form.field[k]).toHaveAttribute('aria-invalid', 'false');
    }
  }
}

/** The error cat of `stage` is on the form with its own picture (loaded) and caption; the other cats are not. Returns the picture seen. */
async function expectErrorCat(form: BriefForm, stage: Stage, caption: string): Promise<string> {
  const cat = form.picture(form.t[stage.alt]);
  await expect(cat).toBeVisible();
  await cat.scrollIntoViewIfNeeded(); // the sticker has its own place in the send row, beside the button; look at it
  // it never lies on a field, an error text or the form's heading (once it has landed: it flies in for .35 s)
  await expect.poll(() => cat.evaluate(img => {
    const fig = img.closest('.errmeme')!, f = fig.closest('form')!, c = fig.getBoundingClientRect();
    return [...f.querySelectorAll<HTMLElement>('input:not([type=hidden]):not(.hp), textarea, .err, .hd h2, .hd h3, label, altcha-widget')]
      .filter(el => (el.matches('.err') ? !!el.textContent?.trim() : true) && el.checkVisibility())
      .filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && c.left < r.right && r.left < c.right && c.top < r.bottom && r.top < c.bottom; })
      .map(el => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${el.className ? '.' + String(el.className).split(' ').join('.') : ''}`);
  }), { message: 'what the error cat covers' }).toEqual([]);
  await expect.poll(() => shownPicture(cat), { message: `picture of the error cat «${form.t[stage.alt]}»` }).toBe(stage.src);
  await expect.poll(() => pictureLoaded(cat), { message: 'the error cat picture loads' }).toBe(true);
  await expect(form.text(caption)).toBeVisible();
  for (const other of ERROR_CAT_STAGES) if (other !== stage) await expect(form.picture(form.t[other.alt])).toBeHidden();
  return shownPicture(cat);
}

/** Text of the 5th+ caption: names exactly the `invalid` fields, in form order. */
const lastCaption = (form: BriefForm, invalid: readonly Field[]) =>
  fillIn(form.t.errCap5, { fields: FIELDS.filter(k => invalid.includes(k)).map(k => form.t[FIELD_NAME[k]]).join(', ') });

/** The page behind the card stays put whatever the visitor does (wheel / PageUp·PageDown, or a finger drag). */
async function expectScrollLocked(page: Page, touch: boolean) {
  const before = await scrollTop(page);
  await tryToScroll(page, { touch, direction: before > 300 ? -1 : 1 });
  await page.waitForTimeout(SCROLL_SETTLE_MS); // a negative check: give a broken lock time to show
  expect(await scrollTop(page), 'the page behind the open card must not scroll').toBe(before);
}

/**
 * The same gestures scroll the page again (also proves they would have scrolled it while the card was open).
 * A gesture lost by a frozen page is repeated; a page that never scrolls still fails.
 */
async function expectScrollFree(page: Page, touch: boolean) {
  const before = await scrollTop(page);
  await expect(async () => {
    await tryToScroll(page, { touch, direction: before > 300 ? -1 : 1 });
    await expect.poll(() => scrollTop(page), { timeout: 2_000 }).not.toBe(before);
  }, 'the page scrolls again once the card is closed').toPass({ timeout: 15_000 });
}

/** Ways to close the thank-you card besides Esc (one brief per visit, so each gets its own page). */
const CLOSERS = {
  'close button': ({ form, touch }) => press(form.closeButton, touch),
  '× button': ({ form, touch }) => press(form.closeCross, touch),
  'click outside the card': ({ page, touch }) => (touch ? page.touchscreen.tap(6, 6) : page.mouse.click(6, 6)),
} satisfies Record<string, (ctx: { page: Page; form: BriefForm; touch: boolean }) => Promise<unknown>>;

const describeRequest = (r: Request) => `${r.method()} ${r.resourceType()} ${r.url()}${r.postData() ? ` body=${r.postData()}` : ''}`;
const safeDecode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

/* ---------- tests ---------- */

for (const place of Object.keys(FORM_PLACES) as FormPlace[]) {
  for (const locale of LOCALES) {
    test.describe(`brief form: ${place} page (${locale})`, () => {
      const you = VISITOR[locale];

      /**
       * Open the page with the form, hydrated (an unhydrated form would submit natively), and scroll down to it
       * like a visitor; it flies in on the way, so wait until it stands still before touching it.
       */
      async function open(page: Page): Promise<BriefForm> {
        await visit(page, locale, FORM_PLACES[place].route);
        await waitForIdle(page, { timeout: 30_000 });
        const form = briefForm(page, locale, place);
        await form.submit.scrollIntoViewIfNeeded();
        await settled(form.submit);
        return form;
      }

      if (place === 'contact') test('a refused spam check says so in the site\'s words, never the server\'s «Error: Server responded with 503»', async ({ page }) => {
        await page.route(`**${BRIEF_API.challenge}*`, route => route.fulfill({ status: 503, contentType: 'application/json', body: '{"ok":false}' }));
        // the browser logs the refused request itself, and the widget its own failure
        allowConsole(page, failedResource(BRIEF_API.challenge, 503), /^ALTCHA .*verification failed/);
        const form = await open(page);
        await form.field.name.focus(); // the first focus in the form starts the check
        await expect(form.text(form.t.powError), 'our own message, in the page language').toBeVisible({ timeout: 20_000 });
        await expect(page.getByText(/Server responded|Error:/), 'no technical text').toHaveCount(0);
      });

      test('empty submits escalate the error cat (tries 1, 3, 5); from the 5th the caption names only the invalid fields', async ({ page, isMobile }) => {
        const form = await open(page);
        const first = ERROR_CAT_STAGES[0];
        await expect(form.picture(form.t[first.alt]), 'no cat before the first try').toBeHidden();
        await expect(form.text(form.t[first.cap])).toBeHidden();

        const pictures: string[] = [], captions: string[] = [];
        for (let tries = 1; tries <= STAGE_AFTER_TRY.length; tries++) {
          await test.step(`empty submit #${tries}`, async () => {
            await press(form.submit, isMobile);
            const stage = ERROR_CAT_STAGES[STAGE_AFTER_TRY[tries - 1]];
            const caption = stage.cap === 'errCap5' ? lastCaption(form, FIELDS) : form.t[stage.cap];
            const picture = await expectErrorCat(form, stage, caption);
            await expectFieldErrors(form, FIELDS);
            if (!pictures.includes(picture)) pictures.push(picture);
            if (!captions.includes(caption)) captions.push(caption);
          });
        }
        expect(pictures, 'three different cats').toHaveLength(3);
        expect(captions, 'three different captions').toHaveLength(3);

        // from the 5th try on, the caption lists what is still wrong right now, nothing more
        const last = ERROR_CAT_STAGES[STAGE_AFTER_TRY[STAGE_AFTER_TRY.length - 1]];
        const steps: { fill: Partial<Record<Field, string>>; invalid: Field[] }[] = [
          { fill: { name: you.name }, invalid: ['email', 'msg'] },
          { fill: { email: you.email }, invalid: ['msg'] },
          { fill: { name: '', msg: you.msg }, invalid: ['name'] },
        ];
        for (const [i, { fill, invalid }] of steps.entries()) {
          await test.step(`submit #${STAGE_AFTER_TRY.length + i + 1} with only ${invalid.join(' + ')} wrong`, async () => {
            await fillBrief(form, fill);
            await press(form.submit, isMobile);
            await expectErrorCat(form, last, lastCaption(form, invalid));
            await expectFieldErrors(form, invalid);
          });
        }
        await expect(form.dialog).toBeHidden();
      });

      test('a valid brief goes to Telegram, then gets the stamp and a modal thank-you card with the kitten; no cookies; Esc closes it', async ({ page, isMobile, request }) => {
        const responses: Response[] = [];
        page.on('response', r => { responses.push(r); });
        const form = await open(page);
        const brief = tagged(you);
        await fillBrief(form, brief);
        for (const line of form.stamp) expect(await seenOpacity(line), 'no stamp before sending').toBe(0);

        // record every request from the click until the card is up and the page is quiet again
        await form.submit.scrollIntoViewIfNeeded();
        await waitForIdle(page);
        const url = page.url();
        const requests: Request[] = [];
        const record = (r: Request) => { requests.push(r); };
        page.on('request', record);
        await press(form.submit, isMobile);

        for (const line of form.stamp) await expect.poll(() => seenOpacity(line), { message: 'the stamp shows' }).toBeGreaterThan(0.5);
        await expect(form.dialog).toBeVisible();
        expect(await isModal(form.dialog), 'the card is a modal dialog').toBe(true);
        await expect(form.closeButton, 'focus moves to the close button').toBeFocused();
        await expect(form.kitten).toBeVisible();
        await expect.poll(() => shownPicture(form.kitten)).toBe(THANKS_PICTURE);
        await expect.poll(() => pictureLoaded(form.kitten), { message: 'the kitten picture loads' }).toBe(true);
        await expect(form.kittenCaption).toBeVisible();
        await waitForIdle(page);
        page.off('request', record);

        // exactly one POST, to our own endpoint and with the spam check's payload; besides it only pictures and a challenge;
        // nothing to other sites, nothing typed in a URL, no navigation. The browser's own fetch of the tab icon does not count.
        const icons = new Set(await tabIcons(page));
        const origin = new URL(url).origin;
        const pageRequests = requests.filter(r => !icons.has(r.url()));
        const posts = pageRequests.filter(r => r.method() === 'POST');
        expect(posts.map(r => new URL(r.url()).pathname), 'one POST, to the brief endpoint').toEqual([BRIEF_API.submit]);
        const sentBody = posts[0].postDataJSON() as Record<string, unknown>;
        expect(sentBody).toMatchObject({ name: brief.name, email: brief.email, message: brief.msg, page: place, locale, company_site: '' });
        expect(String(sentBody.altcha), 'the spam check payload').toMatch(/^[A-Za-z0-9+/]+=*$/);
        expect(pageRequests.filter(r => r.method() !== 'POST' && r.resourceType() !== 'image' && new URL(r.url()).pathname !== BRIEF_API.challenge)
          .map(describeRequest), 'requests other than pictures and the challenge').toEqual([]);
        expect(pageRequests.filter(r => new URL(r.url()).origin !== origin).map(describeRequest), 'requests to other sites').toEqual([]);
        expect(requests.filter(r => Object.values(you).some(v => safeDecode(r.url()).includes(v))).map(describeRequest),
          'what the visitor typed never goes into a URL').toEqual([]);
        expect(page.url(), 'no navigation').toBe(url);

        // the owner gets it: one message, to the configured chat, readable, as HTML
        const inbox = await messagesWith(request, brief.tag);
        expect(inbox, 'one message in Telegram').toHaveLength(1);
        const [message] = inbox;
        expect(message.chat_id).toBe(TEST_SECRETS.TELEGRAM_CHAT_ID);
        expect(message.parse_mode).toBe('HTML');
        for (const v of [brief.name, brief.email, brief.msg]) expect(message.text).toContain(v);
        expect(message.text).toContain(`Сторінка ${pathOf(place, locale)} · мова ${locale}`);
        expect(message.text).toMatch(/\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2} \(Київ\)/);

        // no cookies, from any response
        expect(await page.context().cookies(), 'cookies in the browser').toEqual([]);
        const setCookie = (await Promise.all(responses.map(async r => ((await r.headerValue('set-cookie')) ? r.url() : null)))).filter(Boolean);
        expect(setCookie, 'responses that set a cookie').toEqual([]);

        await expectScrollLocked(page, isMobile);

        await page.keyboard.press('Escape');
        await expect(form.dialog).toBeHidden();
        await expectScrollFree(page, isMobile);
        await expect(form.submit, 'one brief per visit: the button stays off after sending (aria-disabled, still focusable)').toBeDisabled();
        await expect(form.submit).not.toHaveAttribute('disabled');
      });

      for (const [how, close] of Object.entries(CLOSERS)) {
        test(`the ${how} closes the thank-you card`, async ({ page, isMobile }) => {
          const form = await open(page);
          await fillBrief(form, you);
          await press(form.submit, isMobile);
          await expect(form.dialog).toBeVisible();
          await expect(form.closeButton).toBeFocused();
          await close({ page, form, touch: isMobile });
          await expect(form.dialog).toBeHidden();
          await expectScrollFree(page, isMobile);
        });
      }

      test('a filled honeypot blocks the submission', async ({ page, isMobile }) => {
        const form = await open(page);
        await fillBrief(form, you);
        await form.honeypot.fill('https://spam.example'); // what a bot does with every field
        await press(form.submit, isMobile);

        // nothing at all happens: no stamp, no card, no errors, no cat, the button stays on.
        // A negative check: wait as long as a real send needs (stamp at once, card in ~1 s; both stay once shown)
        await page.waitForTimeout(NOTHING_HAPPENS_MS);
        expect(await form.dialog.isVisible(), 'thank-you card').toBe(false);
        for (const line of form.stamp) expect(await seenOpacity(line), 'stamp').toBe(0);
        await expectFieldErrors(form, []);
        await expect(form.picture(form.t[ERROR_CAT_STAGES[0].alt])).toBeHidden();
        await expect(form.submit).toBeEnabled();

        // control: the same brief without the honeypot goes through
        await form.honeypot.fill('');
        await press(form.submit, isMobile);
        await expect(form.dialog).toBeVisible();
      });

      test('with cats off the error cat stays away and the thank-you card works without the kitten', async ({ page, isMobile }) => {
        await setCats(page, 'off', { via: 'storage' });
        const form = await open(page);
        await expect(sel.catsToggle(page, false), 'the site agrees: cats are off').toBeVisible();

        await press(form.submit, isMobile);
        await expectFieldErrors(form, FIELDS);
        await expect(form.picture(form.t[ERROR_CAT_STAGES[0].alt])).toBeHidden();
        await expect(form.text(form.t[ERROR_CAT_STAGES[0].cap])).toBeHidden();

        await fillBrief(form, you);
        await press(form.submit, isMobile);
        for (const line of form.stamp) await expect.poll(() => seenOpacity(line), { message: 'the stamp is not a meme: it shows' }).toBeGreaterThan(0.5);
        await expect(form.dialog).toBeVisible();
        await expect(form.dialog.getByText(form.t.fDone, { exact: true })).toBeVisible();
        await expect(form.closeButton).toBeFocused();
        await expect(page.getByAltText(form.t.okAlt, { exact: true }), 'no kitten').toBeHidden();
        await expect(form.kittenCaption).toBeHidden();
        await expectScrollLocked(page, isMobile);
        await press(form.closeButton, isMobile);
        await expect(form.dialog).toBeHidden();
        await expectScrollFree(page, isMobile);
      });

      test('with reduced motion the cat, the stamp and the card appear at once and the page still cannot scroll', async ({ page, isMobile }) => {
        await reducedMotion(page);
        const form = await open(page);

        await press(form.submit, isMobile);
        const cat = form.picture(form.t[ERROR_CAT_STAGES[0].alt]);
        await expect(cat).toBeVisible();
        expect(await seenOpacity(cat), 'the cat is there at once, no slap-in').toBe(1);

        await fillBrief(form, you);
        await press(form.submit, isMobile);
        await expect(form.dialog).toBeVisible();
        for (const line of form.stamp) expect(await seenOpacity(line), 'the stamp is there at once').toBe(1);
        await expect(form.closeButton).toBeFocused();
        await expect(form.kitten).toBeVisible();
        expect(await seenOpacity(form.kitten), 'the kitten is there at once').toBe(1);
        await expectScrollLocked(page, isMobile); // no smooth-scroll library here: only the page lock holds it
        await press(form.closeButton, isMobile);
        await expect(form.dialog).toBeHidden();
        await expectScrollFree(page, isMobile);
      });

      test('Telegram down: the form shows its error state and keeps the brief; a retry goes through', async ({ page, isMobile, request }) => {
        allowConsole(page, failedResource(BRIEF_API.submit, 502)); // the browser logs the refused POST
        const form = await open(page);
        const brief = tagged(you);
        await fillBrief(form, { ...brief, msg: `${brief.msg} ${TELEGRAM_DOWN}` });
        await press(form.submit, isMobile);

        await expect(form.text(form.t.errSend), 'the line under the button').toBeVisible();
        await expect(form.text(form.t.errNetCap), 'the error cat, with its send caption').toBeVisible();
        await expect(form.picture(form.t[ERROR_CAT_STAGES[0].alt])).toBeVisible();
        await expect(form.dialog).toBeHidden();
        for (const line of form.stamp) expect(await seenOpacity(line), 'no stamp').toBe(0);
        await expect(form.submit, 'the button is back, ready for another try').toBeEnabled();
        await expect(form.field.msg, 'the brief is still there').toHaveValue(`${brief.msg} ${TELEGRAM_DOWN}`);
        expect(await messagesWith(request, brief.tag), 'nothing reached Telegram').toEqual([]);

        // Telegram is back (the brief no longer trips the mock): the same form sends it
        await fillBrief(form, { msg: brief.msg });
        await press(form.submit, isMobile);
        await expect(form.dialog).toBeVisible();
        await expect(form.text(form.t.errSend)).toBeHidden();
        expect(await messagesWith(request, brief.tag)).toHaveLength(1);
      });

      test('field rules: limits as maxlength, names in any script, pragmatic emails, 20+ characters, the counter near the limit', async ({ page }) => {
        const form = await open(page);
        const { name, email, msg } = form.field;
        await expect(name).toHaveAttribute('maxlength', String(BRIEF_LIMITS.name.max));
        await expect(name).toHaveAttribute('autocomplete', 'name');
        await expect(email).toHaveAttribute('maxlength', String(BRIEF_LIMITS.email.max));
        await expect(email).toHaveAttribute('type', 'email');
        await expect(email).toHaveAttribute('inputmode', 'email');
        await expect(email).toHaveAttribute('spellcheck', 'false');
        await expect(msg).toHaveAttribute('maxlength', String(BRIEF_LIMITS.message.max));

        // Tab through the empty form: nothing to complain about yet
        await name.focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Tab');
        await expectFieldErrors(form, []);

        /** Type a value, leave the field, see whether its error shows. */
        const check = async (k: Field, value: string, valid: boolean) => {
          await form.field[k].fill(value);
          await form.field[k].blur();
          const error = form.text(form.t[FIELD_ERROR[k]]);
          if (valid) await expect(error, `«${value}» passes`).toBeHidden();
          else await expect(error, `«${value}» is refused`).toBeVisible();
          await expect(form.field[k]).toHaveAttribute('aria-invalid', String(!valid));
        };
        for (const v of ['Ю', ' Я ', '  ']) await check('name', v, false);
        for (const v of ['Д’Арк-Ковальчук О.', 'Ołeh ʼO\'Brien', '李小龙', 'Zoë  Saldaña', 'Їжак']) await check('name', v, true);
        for (const v of ['name@domain', 'a b@c.ua', 'a@@b.ua', '@b.ua', 'a@b..ua', 'a@.b.ua', `${'x'.repeat(65)}@b.ua`]) await check('email', v, false);
        for (const v of ['x@y.z', 'олена@приклад.укр', 'o.koval+brief@sub.example.com.ua', ' padded@example.com ']) await check('email', v, true);
        await check('msg', 'Коротко й ясно, ok', false); // 18 characters
        await check('msg', 'Сайт для пекарні, до весни', true);

        // after an error, the field is rechecked on every keystroke: the error goes the moment it is right
        await check('name', 'Ю', false);
        await name.press('End');
        await name.pressSequentially('р');
        await expect(form.text(form.t.errName), 'cleared while typing, no blur needed').toBeHidden();
        await expect(name).toHaveAttribute('aria-invalid', 'false');

        // the browser caps every field at its limit, typing and pasting alike
        await name.fill('');
        await name.focus();
        await page.keyboard.insertText('Я'.repeat(BRIEF_LIMITS.name.max + 20));
        await expect(name).toHaveValue('Я'.repeat(BRIEF_LIMITS.name.max));

        // characters left: hidden until close to the limit, then counting down to 0
        const left = (n: number) => form.text(plural(form.t.fLeft, n, locale));
        await msg.fill('');
        await msg.focus();
        await page.keyboard.insertText('а'.repeat(BRIEF_LIMITS.message.countFrom - 1));
        await expect(left(BRIEF_LIMITS.message.max - BRIEF_LIMITS.message.countFrom + 1)).toBeHidden();
        await page.keyboard.insertText('а');
        await expect(left(BRIEF_LIMITS.message.max - BRIEF_LIMITS.message.countFrom)).toBeVisible();
        await page.keyboard.insertText('б'.repeat(BRIEF_LIMITS.message.max));
        expect((await msg.inputValue()).length, 'capped at the limit').toBe(BRIEF_LIMITS.message.max);
        await expect(left(0)).toBeVisible();
      });

      test('a wrong submit focuses the first wrong field and says what to fix; the button never turns disabled', async ({ page, isMobile }) => {
        const form = await open(page);
        await form.field.email.fill('olena@');
        await press(form.submit, isMobile);
        await expect(form.field.name, 'focus goes to the first wrong field').toBeFocused();
        const summary = plural(form.t.errSummary, 3, locale, { fields: FIELDS.map(k => form.t[FIELD_NAME[k]]).join(', ') });
        await expect(page.getByRole('status').filter({ hasText: summary }), 'a short spoken summary').toHaveCount(1);
        await expect(form.submit).toBeEnabled();
        await expect(form.submit).not.toHaveAttribute('aria-disabled');

        await fillBrief(form, { name: you.name, msg: you.msg });
        await press(form.submit, isMobile);
        await expect(form.field.email).toBeFocused();
        await expect(page.getByRole('status').filter({ hasText: plural(form.t.errSummary, 1, locale, { fields: form.t.errF_email }) })).toHaveCount(1);
      });

      test('the message field grows with the text up to its limit, then scrolls inside itself; it cannot be resized', async ({ page, isMobile }) => {
        const form = await open(page);
        const box = form.field.msg;
        const size = () => box.evaluate(el => ({ h: el.getBoundingClientRect().height, scroll: el.scrollHeight, client: el.clientHeight, top: el.scrollTop }));
        expect(await box.evaluate(el => getComputedStyle(el).resize)).toBe('none');
        const empty = await size();
        expect(empty.h, 'empty: five lines').toBeGreaterThan(149);
        expect(empty.h).toBeLessThan(154);

        await box.fill(Array.from({ length: 7 }, (_, i) => `рядок ${i + 1}`).join('\n'));
        const grown = await size();
        expect(grown.h, 'grows with the text').toBeGreaterThan(empty.h + 10);
        await box.fill(Array.from({ length: 40 }, (_, i) => `рядок ${i + 1}`).join('\n'));
        const full = await size();
        expect(full.h, 'stops at its limit').toBeGreaterThan(338);
        expect(full.h).toBeLessThan(343);
        expect(full.scroll, 'the rest scrolls inside').toBeGreaterThan(full.client);

        // the wheel over the field scrolls the field, not the page (a mouse wheel: desktop)
        if (isMobile) return;
        await box.evaluate(el => { el.scrollTop = 0; });
        await box.scrollIntoViewIfNeeded();
        await settled(box);
        const pageY = await scrollTop(page);
        const r = (await box.boundingBox())!;
        await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
        await page.mouse.wheel(0, 400);
        await expect.poll(async () => (await size()).top, { message: 'the field scrolled' }).toBeGreaterThan(0);
        await page.waitForTimeout(SCROLL_SETTLE_MS); // a negative check: give smooth scrolling time to move the page
        expect(await scrollTop(page), 'the page stayed').toBe(pageY);
      });

      test('the spam check is in the form, solves itself once the visitor starts, and is reachable by keyboard', async ({ page }) => {
        const form = await open(page);
        const widget = spamCheck(page);
        await expect(widget).toBeVisible();
        const box = widget.getByRole('checkbox');
        await expect(box).toBeAttached();
        await expect(page.getByText(form.t.powNote, { exact: true })).toBeVisible();
        await form.field.name.focus();
        await expect(box, 'solved without a click').toBeChecked({ timeout: 20_000 });
        await expect(widget.getByText(form.t.powVerified, { exact: true })).toBeVisible();
        expect(await page.context().cookies(), 'no cookies').toEqual([]);
      });
    });
  }
}

/* ---------- the endpoint, attacked directly ---------- */

test.describe('brief endpoint', () => {
  // HTTP only, the same for every screen: once is enough
  test.beforeEach(({ isMobile }) => { test.skip(isMobile, 'no browser involved'); });
  test.describe.configure({ timeout: 120_000 });

  /** A delivered brief: solved challenge, the fill time waited out, posted; resolves to the tag in its message. */
  async function deliver(request: Parameters<typeof postBrief>[0], baseURL: string, over: Parameters<typeof briefBody>[0] = {}) {
    const ip = visitorIp(), tag = `e2e-${randomUUID()}`;
    const { payload, receivedAt } = await solvedPayload(request, ip);
    await waitOutFillTime(receivedAt);
    const body = briefBody({ message: `Потрібен лендинг для пекарні до весни #${tag}`, ...over, altcha: payload });
    const res = await postBrief(request, baseURL, body, { ip });
    return { res, tag, body, ip };
  }

  test('a valid brief is delivered: the visitor\'s text is escaped, labels are readable', async ({ request, baseURL }) => {
    const { res, tag } = await deliver(request, baseURL!, {
      name: '<b>Ія</b> & Co', page: 'contact', locale: 'en', need: ['shop', 'audit'], budget: 'b2', when: 'w1',
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers()['set-cookie'], 'no cookie').toBeUndefined();
    const [message] = await messagesWith(request, tag);
    expect(message.text).toContain('<b>Ім’я:</b> &lt;b&gt;Ія&lt;/b&gt; &amp; Co');
    expect(message.text).toContain('<b>Що потрібно:</b> Магазин, Аудит швидкості');
    expect(message.text).toContain('<b>Бюджет:</b> $3 000–7 000');
    expect(message.text).toContain('<b>Коли стартуємо:</b> Цього місяця');
    expect(message.text).toContain('Сторінка /en/contact · мова en');
    expect(message.link_preview_options?.is_disabled).toBe(true);
  });

  test('a solved challenge is good for one brief only (replay refused)', async ({ request, baseURL }) => {
    const { res, body, tag } = await deliver(request, baseURL!);
    expect(res.status()).toBe(200);
    const again = await postBrief(request, baseURL!, body, { ip: visitorIp() });
    expect(again.status()).toBe(400);
    expect(await again.json(), 'nothing but ok: false').toEqual({ ok: false });
    expect(await messagesWith(request, tag)).toHaveLength(1);
  });

  test('missing, empty, garbage, tampered and expired ALTCHA payloads are refused', async ({ request, baseURL }) => {
    const ip = () => visitorIp();
    const noAltcha: Partial<ReturnType<typeof briefBody>> = briefBody();
    delete noAltcha.altcha;
    expect((await postBrief(request, baseURL!, noAltcha, { ip: ip() })).status(), 'no altcha field').toBe(400);
    expect((await postBrief(request, baseURL!, briefBody({ altcha: '' }), { ip: ip() })).status(), 'empty').toBe(400);
    expect((await postBrief(request, baseURL!, briefBody({ altcha: 'bm90IGEgcGF5bG9hZA==' }), { ip: ip() })).status(), 'garbage').toBe(400);

    const { payload, receivedAt } = await solvedPayload(request, ip());
    await waitOutFillTime(receivedAt);
    const decoded = JSON.parse(Buffer.from(payload, 'base64').toString());
    const reencode = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64');
    const flip = (hex: string) => (hex[0] === '0' ? '1' : '0') + hex.slice(1);
    const wrongKey = reencode({ ...decoded, solution: { ...decoded.solution, derivedKey: flip(decoded.solution.derivedKey) } });
    expect((await postBrief(request, baseURL!, briefBody({ altcha: wrongKey }), { ip: ip() })).status(), 'wrong solution').toBe(400);
    const longer = reencode({ ...decoded, challenge: { ...decoded.challenge, parameters: { ...decoded.challenge.parameters, expiresAt: decoded.challenge.parameters.expiresAt + 3600 } } });
    expect((await postBrief(request, baseURL!, briefBody({ altcha: longer }), { ip: ip() })).status(), 'tampered expiry').toBe(400);

    const expired = await forgedPayload({ issuedAt: Date.now() - 10 * 60_000, expiresAt: Date.now() - 60_000 });
    expect((await postBrief(request, baseURL!, briefBody({ altcha: expired }), { ip: ip() })).status(), 'expired').toBe(400);
    // control: the untouched payload still goes through
    expect((await postBrief(request, baseURL!, briefBody({ altcha: payload }), { ip: ip() })).status(), 'control').toBe(200);
  });

  test('too fast to be a person: refused before the minimum fill time, accepted after it', async ({ request, baseURL }) => {
    // signed with the test key, so the issue time is whatever we say: the server alone decides by its own clock.
    // (A challenge from the server, solved and posted at once, can take longer than the minimum on a busy machine.)
    const tag = `e2e-${randomUUID()}`;
    const body = (altcha: string) => briefBody({ message: `Швидко-швидко, але чесно #${tag}`, altcha });
    const now = Date.now(), expiresAt = now + 5 * 60_000;
    const justIssued = await forgedPayload({ issuedAt: Date.now() + 60_000, expiresAt }); // the server sees no time since issue
    expect((await postBrief(request, baseURL!, body(justIssued), { ip: visitorIp() })).status(), 'within the minimum').toBe(400);
    const issuedEarlier = await forgedPayload({ issuedAt: Date.now() - BRIEF_MIN_FILL_MS - 1000, expiresAt });
    expect((await postBrief(request, baseURL!, body(issuedEarlier), { ip: visitorIp() })).status(), 'after the minimum').toBe(200);
    expect(await messagesWith(request, tag)).toHaveLength(1);
  });

  test('only same-origin JSON POSTs of a sane size are read', async ({ request, baseURL }) => {
    const body = briefBody({ altcha: 'x' });
    const status = async (o: Partial<Parameters<typeof postBrief>[3]>, b: unknown = body) =>
      (await postBrief(request, baseURL!, b, { ip: visitorIp(), ...o })).status();
    expect(await status({ origin: 'https://evil.example' }), 'another site').toBe(403);
    expect(await status({ origin: null }), 'no Origin, no Referer').toBe(403);
    expect(await status({ headers: { 'sec-fetch-site': 'cross-site' } }), 'fetch metadata says cross-site').toBe(403);
    expect(await status({ contentType: 'text/plain' }), 'not JSON').toBe(415);
    expect(await status({ contentType: 'application/x-www-form-urlencoded', raw: 'name=a' }), 'a form post').toBe(415);
    expect(await status({ raw: JSON.stringify({ ...body, message: 'я'.repeat(20_000) }) }), 'oversized body').toBe(413);
    expect(await status({ raw: '{"name":' }), 'broken JSON').toBe(400);
    expect((await request.get(BRIEF_API.submit)).status(), 'GET').toBe(405);
  });

  test('the schema: unknown fields, over-long and wrong values are refused; any script and apostrophes in names pass', async ({ request, baseURL }) => {
    const status = async (over: Record<string, unknown>) =>
      (await postBrief(request, baseURL!, { ...briefBody({ altcha: 'x' }), ...over }, { ip: visitorIp() })).status();
    // refused by the schema (400) before the spam check is even looked at
    const bad: [string, Record<string, unknown>][] = [
      ['an unknown field', { phone: '+380000000000' }],
      ['name over 100', { name: 'Я'.repeat(BRIEF_LIMITS.name.max + 1) }],
      ['a one-letter name', { name: 'Ю' }],
      ['a name of control characters', { name: '\u0000\u0007' }],
      ['email without a dot in the domain', { email: 'olena@localhost' }],
      ['email with a space', { email: 'olena koval@example.com' }],
      ['email with two @', { email: 'olena@@example.com' }],
      ['email local part over 64', { email: `${'o'.repeat(65)}@example.com` }],
      ['email over 254', { email: `o@${'d'.repeat(250)}.com` }],
      ['message under 20', { message: 'Коротко й ясно, ok' }],
      ['message over 3000', { message: 'я'.repeat(BRIEF_LIMITS.message.max + 1) }],
      ['an unknown need', { need: ['crypto'] }],
      ['a need twice', { need: ['site', 'site'] }],
      ['need not a list', { need: 'site' }],
      ['an unknown budget', { page: 'contact', budget: 'b9' }],
      ['budget on the home brief', { budget: 'b1' }],
      ['an unknown page', { page: 'admin' }],
      ['an unknown language', { locale: 'ru' }],
      ['a number for a name', { name: 42 }],
    ];
    for (const [what, over] of bad) expect(await status(over), what).toBe(400);
    // names in any script, with apostrophes, and a Unicode email: delivered for real
    for (const name of ['Д’Арк-Ковальчук О.', 'Ołeh ʼO\'Brien', '李小龙', 'Zoë Saldaña']) {
      const { res } = await deliver(request, baseURL!, { name, email: 'олена@приклад.укр' });
      expect(res.status(), name).toBe(200);
    }
  });

  test('a filled honeypot is dropped silently: ok for the bot, nothing for Telegram', async ({ request, baseURL }) => {
    const { res, tag } = await deliver(request, baseURL!, { company_site: 'https://spam.example' });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(await messagesWith(request, tag)).toEqual([]);
  });

  test('rate limit: the 6th brief from one address within 10 minutes gets 429 with Retry-After', async ({ request, baseURL }) => {
    const ip = visitorIp();
    for (let i = 1; i <= 5; i++) expect((await postBrief(request, baseURL!, { nope: i }, { ip })).status(), `try ${i}`).toBe(400);
    const sixth = await postBrief(request, baseURL!, { nope: 6 }, { ip });
    expect(sixth.status()).toBe(429);
    expect(Number(sixth.headers()['retry-after'])).toBeGreaterThan(0);
    // another address is not affected
    expect((await postBrief(request, baseURL!, { nope: 7 }, { ip: visitorIp() })).status()).toBe(400);
    // only the trusted hop's entry counts (TRUSTED_PROXY_HOPS=1, the last one): an address the visitor puts in front,
    // or Vercel's and nginx's own headers sent by the visitor to a server that is not behind them, change nothing
    const forged = { 'x-real-ip': visitorIp(), 'x-vercel-forwarded-for': visitorIp() };
    expect((await postBrief(request, baseURL!, { nope: 8 }, { ip: `${visitorIp()}, ${ip}`, headers: forged })).status(), 'forged headers').toBe(429);
    // challenges have their own limit
    let last = 0;
    for (let i = 0; i < 31; i++) last = (await request.get(BRIEF_API.challenge, { headers: { 'x-forwarded-for': ip } })).status();
    expect(last, 'the 31st challenge').toBe(429);
  });

  test('the secrets never reach a client bundle or a response', async ({ request, baseURL }) => {
    const secrets = Object.values(TEST_SECRETS);
    // every file the browser can load: .next/static (JS, CSS, media)
    const files: string[] = [];
    const walk = async (dir: string) => {
      for (const e of await readdir(dir, { withFileTypes: true })) {
        const p = join(dir, e.name);
        if (e.isDirectory()) await walk(p); else files.push(p);
      }
    };
    await walk(join(process.cwd(), '.next', 'static'));
    expect(files.length, 'the build is there').toBeGreaterThan(10);
    for (const file of files) {
      const text = await readFile(file, 'latin1');
      for (const s of secrets) expect(text.includes(s), `${s.slice(0, 12)}… in ${file}`).toBe(false);
    }
    // and nothing the server answers: pages with the form, a challenge, a brief's response
    const challenge = await request.get(BRIEF_API.challenge, { headers: { 'x-forwarded-for': visitorIp() } });
    const bodies = [await challenge.text(), await (await request.get('/')).text(), await (await request.get('/en/contact')).text()];
    const { res } = await deliver(request, baseURL!);
    bodies.push(await res.text(), JSON.stringify(res.headers()), JSON.stringify(challenge.headers()));
    for (const b of bodies) for (const s of secrets) expect(b.includes(s)).toBe(false);
  });
});
