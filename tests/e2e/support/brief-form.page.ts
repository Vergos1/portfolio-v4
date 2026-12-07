import type { Locator, Page } from '@playwright/test';
import { MESSAGES, type Locale } from './i18n';

export const FORM_PLACES = {
  home: { route: '/', full: false },
  contact: { route: '/contact', full: true },
} as const;
export type FormPlace = keyof typeof FORM_PLACES;

export const formTexts = (locale: Locale, place: FormPlace) => {
  const m = MESSAGES[locale];
  return FORM_PLACES[place].full ? { ...m.form, ...m.formFull } : { ...m.form };
};
export type FormTexts = ReturnType<typeof formTexts>;

export const FIELDS = ['name', 'email', 'msg'] as const;
export type Field = (typeof FIELDS)[number];
export const FIELD_ERROR = { name: 'errName', email: 'errMail', msg: 'errMsg' } as const satisfies Record<Field, keyof FormTexts>;
export const FIELD_NAME = { name: 'errF_name', email: 'errF_email', msg: 'errF_msg' } as const satisfies Record<Field, keyof FormTexts>;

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
    honeypot: page.locator('input[name="company_site"]'),
    text: (s: string) => page.getByText(s, { exact: true }),
    picture: (alt: string) => page.getByAltText(alt, { exact: true }),
    stamp: [page.getByText(t.stamp, { exact: true }), page.getByText(t.stampS, { exact: true })] as const,
    dialog,
    closeButton: closeButtons.filter({ hasText: t.close }),
    closeCross: closeButtons.filter({ hasNotText: t.close }),
    kitten: dialog.getByRole('img', { name: t.okAlt, exact: true }),
    kittenCaption: dialog.getByText(t.okCap, { exact: true }),
  };
}
export type BriefForm = ReturnType<typeof briefForm>;

export const shownPicture = (img: Locator) =>
  img.evaluate((el: HTMLImageElement) => {
    const u = new URL(el.currentSrc || el.src, location.href);
    return u.pathname === '/_next/image' ? (u.searchParams.get('url') ?? '') : u.pathname;
  });

export const pictureLoaded = (img: Locator) => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0);

export const seenOpacity = (el: Locator) =>
  el.evaluate(node => {
    let o = 1;
    for (let n: Element | null = node; n; n = n.parentElement) o *= Number(getComputedStyle(n).opacity);
    return o;
  });

export const isModal = (dialog: Locator) => dialog.evaluate(el => el.matches(':modal'));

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

export const tabIcons = (page: Page) =>
  page.evaluate(() => [
    new URL('/favicon.ico', location.href).href,
    ...[...document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"], link[rel~="apple-touch-icon"]')].map(l => l.href),
  ]);

export const scrollTop = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

export async function tryToScroll(page: Page, { touch, direction }: { touch: boolean; direction: 1 | -1 }): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const x = Math.round(width / 2), y = Math.round(height / 2);
  if (touch) {
    // Playwright has no swipe; raw touch events through CDP (Chrome only, like the whole suite).
    const cdp = await page.context().newCDPSession(page);
    const at = (py: number) => [{ x, y: py, id: 1 }];
    const distance = 320 * direction;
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

export function plural(message: string, n: number, locale: Locale, values: Record<string, string> = {}): string {
  const m = /^\{n, plural, ([\s\S]*)\}$/.exec(message);
  if (!m) return fillIn(message, values);
  const forms: Record<string, string> = {};
  for (const [, key, text] of m[1].matchAll(/(\w+) \{((?:[^{}]|\{\w+\})*)\}/g)) forms[key] = text;
  const form = forms[new Intl.PluralRules(locale).select(n)] ?? forms.other ?? '';
  return fillIn(form.replace(/#/g, String(n)), values);
}

export const spamCheck = (page: Page) => page.locator('form.anketa altcha-widget');
