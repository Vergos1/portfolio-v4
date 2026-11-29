/* The brief form («Анкета замовника»: home #contact and the longer one on /contact) as a visitor sees it.
   Used by brief-form.spec.ts. Locators go by role, label, visible text and alt text; the honeypot is the
   only CSS hook (bots find it by its field name), so a markup refactor changes this file only. */
import type { Locator, Page } from '@playwright/test';
import { MESSAGES, type Locale } from './i18n';

/** Where the form lives. /contact renders the long brief: `formFull` texts override `form`. */
export const FORM_PLACES = {
  home: { route: '/', full: false },
  contact: { route: '/contact', full: true },
} as const;
export type FormPlace = keyof typeof FORM_PLACES;

/** The form's texts exactly as the component picks them (BriefForm: formFull wins on /contact). */
export const formTexts = (locale: Locale, place: FormPlace) => {
  const m = MESSAGES[locale];
  return FORM_PLACES[place].full ? { ...m.form, ...m.formFull } : { ...m.form };
};
export type FormTexts = ReturnType<typeof formTexts>;

/** The three checked fields, in the order the form lists them. */
export const FIELDS = ['name', 'email', 'msg'] as const;
export type Field = (typeof FIELDS)[number];
/** Inline error under each field. */
export const FIELD_ERROR = { name: 'errName', email: 'errMail', msg: 'errMsg' } as const satisfies Record<Field, keyof FormTexts>;
/** How the 5th+ error caption names each field. */
export const FIELD_NAME = { name: 'errF_name', email: 'errF_email', msg: 'errF_msg' } as const satisfies Record<Field, keyof FormTexts>;

/** Plain {placeholder} substitution, as next-intl renders a message with string arguments. */
export const fillIn = (message: string, values: Record<string, string>) =>
  message.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);

export function briefForm(page: Page, locale: Locale, place: FormPlace) {
  const t = formTexts(locale, place);
  const dialog = page.getByRole('dialog', { name: t.fDone, exact: true });
  const closeButtons = dialog.getByRole('button', { name: t.close, exact: true });
  return {
    t,
    field: {
      name: page.getByLabel(t.fName, { exact: true }),
      email: page.getByLabel(t.fMail, { exact: true }),
      msg: page.getByLabel(t.fMsg, { exact: true }),
    } satisfies Record<Field, Locator>,
    submit: page.getByRole('button', { name: t.fSend, exact: true }),
    /** Hidden «company_site» field: people never see it, bots fill it. */
    honeypot: page.locator('input[name="company_site"]'),
    /** Text on the screen (exact match): inline errors, error cat captions. */
    text: (s: string) => page.getByText(s, { exact: true }),
    /** Error cat picture by its alt text (the sticker is decorative: aria-hidden, so not an img role). */
    picture: (alt: string) => page.getByAltText(alt, { exact: true }),
    /** «ПРИЙНЯТО» stamp: its two lines. */
    stamp: [page.getByText(t.stamp, { exact: true }), page.getByText(t.stampS, { exact: true })] as const,
    /** Thank-you dialog, named by its message. */
    dialog,
    /** Big «Закрити» / «Close» button at the bottom of the card (focused when the card opens). */
    closeButton: closeButtons.filter({ hasText: t.close }),
    /** «×» in the corner, with the same accessible name. */
    closeCross: closeButtons.filter({ hasNotText: t.close }),
    kitten: dialog.getByRole('img', { name: t.okAlt, exact: true }),
    kittenCaption: dialog.getByText(t.okCap, { exact: true }),
  };
}
export type BriefForm = ReturnType<typeof briefForm>;

/* ---------- what the visitor sees ---------- */

/**
 * The picture an <img> shows, as the site path of the original file ('/memes/m43.jpg'),
 * also when it is served through the Next image optimizer (/_next/image?url=…).
 */
export const shownPicture = (img: Locator) =>
  img.evaluate((el: HTMLImageElement) => {
    const u = new URL(el.currentSrc || el.src, location.href);
    return u.pathname === '/_next/image' ? (u.searchParams.get('url') ?? '') : u.pathname;
  });

/** The image has finished loading and is not broken. */
export const pictureLoaded = (img: Locator) => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);

/** Opacity as the eye sees it: the element's own opacity times every ancestor's (Playwright's toBeVisible ignores opacity). */
export const seenOpacity = (el: Locator) =>
  el.evaluate(node => {
    let o = 1;
    for (let n: Element | null = node; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return o;
  });

/** A modal dialog (showModal): the rest of the page is inert while it is open. */
export const isModal = (dialog: Locator) => dialog.evaluate(el => el.matches(':modal'));

/**
 * Resolves once the element has kept its place and size on screen for `quietMs`.
 * The form flies in when it scrolls into view; a press during the fly-in can land where the button
 * was a moment earlier (a touch gesture's click is aimed when the finger lifts, not when it lands).
 */
export const settled = (target: Locator, quietMs = 300) =>
  target.evaluate((el, quiet) => new Promise<void>(resolve => {
    let last = '', since = performance.now();
    const frame = (now: number) => {
      const r = el.getBoundingClientRect();
      const box = [r.x, r.y, r.width, r.height].map(v => v.toFixed(1)).join();
      if (box !== last) { last = box; since = now; }
      if (now - since >= quiet) resolve(); else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }), quietMs);

/**
 * URLs of the tab icons. The browser fetches them on its own schedule (late under load), so a request
 * for one of them is never the page sending anything.
 */
export const tabIcons = (page: Page) =>
  page.evaluate(() => [
    new URL('/favicon.ico', location.href).href,
    ...[...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel~="apple-touch-icon"]')].map(l => l.href),
  ]);

/** Vertical scroll position of the page, in whole pixels. */
export const scrollTop = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/**
 * Try to scroll the page the way the visitor would: a finger drag on touch devices,
 * the mouse wheel and the PageUp/PageDown key on desktop. `direction` 1 = down, -1 = up.
 * Does not wait for smooth scrolling to finish.
 */
export async function tryToScroll(page: Page, { touch, direction }: { touch: boolean; direction: 1 | -1 }): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width / 2), y = Math.round(height / 2);
  if (touch) {
    // Playwright has no swipe; raw touch events through CDP (Chrome only, like the whole suite).
    const cdp = await page.context().newCDPSession(page);
    const at = (py: number) => [{ x, y: py, id: 1 }];
    const distance = 320 * direction; // the finger moves against the scroll direction
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(y + distance / 2) });
    for (let i = 1; i <= 16; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(Math.round(y + distance / 2 - (distance * i) / 16)) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
    return;
  }
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, 600 * direction);
  await page.keyboard.press(direction > 0 ? 'PageDown' : 'PageUp');
}

/**
 * An ICU plural message as next-intl renders it: {n, plural, one {…} few {…} many {…} other {…}}, # = the number,
 * {name} = a value. Enough for the brief's counter and error summary.
 */
export function plural(message: string, n: number, locale: Locale, values: Record<string, string> = {}): string {
  const m = /^\{n, plural, ([\s\S]*)\}$/.exec(message);
  if (!m) return fillIn(message, values);
  const forms: Record<string, string> = {};
  for (const [, key, text] of m[1].matchAll(/(\w+) \{((?:[^{}]|\{\w+\})*)\}/g)) forms[key] = text;
  const form = forms[new Intl.PluralRules(locale).select(n)] ?? forms.other ?? '';
  return fillIn(form.replace(/#/g, String(n)), values);
}

/** The spam check's box (ALTCHA web component) inside the form. */
export const spamCheck = (page: Page) => page.locator('form.anketa altcha-widget');
