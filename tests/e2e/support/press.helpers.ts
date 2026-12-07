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
export const bootAt = (page: Page) => page.evaluate(() => (window as unknown as PressWindow & { __pressBoot?: { t: number } }).__pressBoot?.t ?? null);
export const waitBootDone = (page: Page, timeout = 8_000) => page.waitForFunction(() => {
  const w = window as unknown as PressWindow;
  return !!w.__pressBoot && (w.__pressBoot.mode === 'idle' || w.__pressLog.some(e => e.n === 'idle'));
}, undefined, { timeout });
export const clearPress = (page: Page) => page.evaluate(() => {
  const w = window as unknown as PressWindow; w.__pressLog.length = 0; w.__pressStates.length = 0;
});

export async function waitPressIdle(page: Page, timeout = 8_000): Promise<void> {
  await page.waitForFunction(() => {
    const w = window as unknown as PressWindow;
    return w.__pressLog.some(e => e.n === 'idle') && document.querySelector('zine-press')?.getAttribute('data-state') === 'idle';
  }, undefined, { timeout });
}

export const sampleFrames = (page: Page, ms: number) => page.evaluate(ms => new Promise<[string, number][]>(res => {
  const out: [string, number][] = [], t0 = performance.now();
  const f = () => {
    out.push([document.querySelector('zine-press')?.getAttribute('data-state') || '', document.documentElement.scrollWidth]);
    if (performance.now() - t0 < ms) requestAnimationFrame(f); else res(out);
  };
  f();
}), ms);
