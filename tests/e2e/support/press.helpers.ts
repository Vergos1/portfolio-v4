/* Hooks and helpers for press.spec.ts only. The press overlay <zine-press> is decorative (its frame is aria-hidden, no
   role), so it is reached by its element name and classes; its state lives in data-state. The page records every state
   change and every press:* event from the very first script, so a test reads what happened instead of racing it. */
import type { Page } from '@playwright/test';

export const pressSel = {
  overlay: (page: Page) => page.locator('zine-press'),
  frame: (page: Page) => page.locator('zine-press .press-frame'),
  stamp: (page: Page) => page.locator('zine-press .press-stamp'),
  slug: (page: Page) => page.locator('zine-press .press-slug'),
  status: (page: Page) => page.locator('zine-press .press-status'),
  sticker: (page: Page) => page.locator('zine-press .press-sticker'),
  top: (page: Page) => page.locator('zine-press .press-top'),
  cornerCat: (page: Page) => page.locator('body > #loadcat'),
};

export type PressEvent = { n: string; t: number; mode?: string; kind?: string; v?: number | null; R?: number };
type PressWindow = Window & { __pressLog: PressEvent[]; __pressStates: [string, number][]; __pressBoot?: { mode: string } };

/** Records press:* events and data-state changes (with performance.now()) on every document of the page. */
export async function recordPress(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as PressWindow;
    w.__pressLog = []; w.__pressStates = [];
    for (const n of ['boot', 'push', 'commit', 'ready', 'snap', 'stamp', 'reveal', 'idle', 'cancel']) {
      document.addEventListener(`press:${n}`, e => w.__pressLog.push({ n, ...(e as CustomEvent).detail }));
    }
    new MutationObserver(list => {
      for (const m of list) {
        const el = m.target as HTMLElement;
        if (el.localName === 'zine-press') w.__pressStates.push([el.dataset.state || '', performance.now()]);
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
  });
}

export const pressEvents = (page: Page) => page.evaluate(() => (window as unknown as PressWindow).__pressLog);
export const pressStates = (page: Page) => page.evaluate(() => (window as unknown as PressWindow).__pressStates.map(s => s[0]));
export const bootMode = (page: Page) => page.evaluate(() => (window as unknown as PressWindow).__pressBoot?.mode ?? null);
/** When the boot script ran (performance.now()), or null before it did. */
export const bootAt = (page: Page) => page.evaluate(() => (window as unknown as PressWindow & { __pressBoot?: { t: number } }).__pressBoot?.t ?? null);
/** Waits until the first-load sequence is over: the preloader went idle, or there never was one. */
export const waitBootDone = (page: Page, timeout = 8_000) => page.waitForFunction(() => {
  const w = window as unknown as PressWindow;
  return !!w.__pressBoot && (w.__pressBoot.mode === 'idle' || w.__pressLog.some(e => e.n === 'idle'));
}, undefined, { timeout });
/** Forget what was recorded so far (before the next interaction). */
export const clearPress = (page: Page) => page.evaluate(() => {
  const w = window as unknown as PressWindow; w.__pressLog.length = 0; w.__pressStates.length = 0;
});

/** Waits until the press has finished a sequence (press:idle recorded) and the overlay is idle again. */
export async function waitPressIdle(page: Page, timeout = 8_000): Promise<void> {
  await page.waitForFunction(() => {
    const w = window as unknown as PressWindow;
    return w.__pressLog.some(e => e.n === 'idle') && document.querySelector('zine-press')?.getAttribute('data-state') === 'idle';
  }, undefined, { timeout });
}

/** Every animation frame for `ms`: [data-state, documentElement.scrollWidth]. */
export const sampleFrames = (page: Page, ms: number) => page.evaluate(ms => new Promise<[string, number][]>(res => {
  const out: [string, number][] = [], t0 = performance.now();
  const f = () => {
    out.push([document.querySelector('zine-press')?.getAttribute('data-state') || '', document.documentElement.scrollWidth]);
    if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(out);
  };
  f();
}), ms);
