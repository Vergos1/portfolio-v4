import type { Locator, Page, Request } from '@playwright/test';
import { KONAMI, RAIN_COUNT } from '@/constants';
import { expect, memeOf, waitForIdle, type CatsMode } from './fixtures';
import { sel } from './selectors';

export const catsSel = {
  copyButton: (scope: Page | Locator, contact: string, name: string) =>
    scope.getByText(contact, { exact: true }).locator('xpath=ancestor::*[.//button][1]').getByRole('button', { name: `${name} ${contact}`, exact: true }),
};

export async function visibleCats(page: Page): Promise<string[]> {
  const urls = await page.evaluate(() => [...document.images]
    .filter(img => img.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    .map(img => img.currentSrc || img.src));
  return urls.map(memeOf).filter((id): id is string => id !== null);
}

export type MemeRequest = { afterLoad: boolean; finished: boolean };

export function watchMemeRequests(page: Page, cat: string): () => MemeRequest[] {
  const seen = new Map<Request, MemeRequest>();
  let loaded = false;
  page.on('load', () => { loaded = true; });
  page.on('request', request => { if (memeOf(request.url()) === cat) seen.set(request, { afterLoad: loaded, finished: false }); });
  page.on('requestfinished', request => { const entry = seen.get(request); if (entry) entry.finished = true; });
  return () => [...seen.values()].map(entry => ({ ...entry }));
}

export type ToastView = { text: string; picture: { cat: string | null; loaded: boolean } | null };

export async function toastNow(page: Page): Promise<ToastView | null> {
  const raw = await sel.toast(page).evaluateAll(([box]) => {
    const text = box?.textContent?.trim();
    if (!box || !text) return null;
    const img = [...box.querySelectorAll('img')].find(i => i.checkVisibility());
    return { text, picture: img ? { url: img.currentSrc || img.src, loaded: img.complete && img.naturalWidth > 0 } : null };
  });
  return raw && { text: raw.text, picture: raw.picture && { cat: memeOf(raw.picture.url), loaded: raw.picture.loaded } };
}

export async function showerNow(page: Page): Promise<{ cats: string[]; loaded: number; onScreen: number }> {
  const imgs = await sel.catRain(page).evaluateAll(els => (els as HTMLImageElement[]).map(img => {
    const r = img.getBoundingClientRect();
    return {
      url: img.currentSrc || img.src,
      loaded: img.complete && img.naturalWidth > 0,
      onScreen: r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth,
    };
  }));
  return { cats: imgs.map(i => memeOf(i.url) ?? i.url), loaded: imgs.filter(i => i.loaded).length, onScreen: imgs.filter(i => i.onScreen).length };
}

export async function showerSize(page: Page): Promise<number> {
  const fine = await page.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
  return RAIN_COUNT[fine ? 'fine' : 'touch'];
}

const UK_KEYS: Partial<Record<string, { code: string; keyCode: number }>> = {
  к: { code: 'KeyR', keyCode: 82 }, і: { code: 'KeyS', keyCode: 83 }, т: { code: 'KeyN', keyCode: 78 }, и: { code: 'KeyB', keyCode: 66 },
};
const ASCII = /^[\x20-\x7e]$/;

export async function typeKeys(page: Page, text: string): Promise<void> {
  const cdp = [...text].some(ch => !ASCII.test(ch)) ? await page.context().newCDPSession(page) : null;
  try {
    for (const ch of text) {
      if (!cdp || ASCII.test(ch)) { await page.keyboard.press(ch); continue; }
      const key = UK_KEYS[ch], code = key?.code ?? '', keyCode = key?.keyCode ?? 0;
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: ch, code, windowsVirtualKeyCode: keyCode, text: ch, unmodifiedText: ch });
      await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch, code, windowsVirtualKeyCode: keyCode });
    }
  } finally {
    await cdp?.detach();
  }
}

/**
 * Tap one spot `times` times in quick succession, the way a finger does: every touch goes out at once and the page
 * takes them as fast as it can. page.touchscreen.tap() waits for the page to acknowledge each tap first, and on
 * a busy machine (mobile emulation, DPR 3) that can take longer than the site allows between the taps of a
 * multi-tap, which would turn the gesture into separate single taps.
 */
export async function tapQuickly(page: Page, { x, y }: { x: number; y: number }, times: number): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  try {
    const sent: Promise<unknown>[] = [];
    for (let i = 0; i < times; i++) {
      sent.push(cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }));
      sent.push(cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }));
    }
    await Promise.all(sent);
  } finally {
    await cdp.detach();
  }
}

export async function pressCatsSwitch(page: Page, mode: CatsMode): Promise<void> {
  const want = mode === 'on';
  await waitForIdle(page);
  await expect(async () => {
    if ((await sel.catsToggle(page, true).count() > 0) !== want) await sel.catsToggle(page).press('Enter');
    await expect(sel.catsToggle(page, want)).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
}

export async function pressKonami(page: Page): Promise<void> {
  for (const key of KONAMI) await page.keyboard.press(key);
}

export const clipboardText = (page: Page): Promise<string> => page.evaluate(() => navigator.clipboard.readText());

export async function holdScripts(page: Page): Promise<() => void> {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/*', async route => {
    if (route.request().resourceType() === 'script') await gate;
    try { await route.fallback(); } catch { }
  });
  return release;
}
