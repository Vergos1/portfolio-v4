/* Measuring helpers for tests/e2e/lab.spec.ts. The lab's demos are drawn by animation, physics and canvases,
   so tests look at what a visitor sees: where things are on screen and in what order, how heavy letters are,
   and what the pixels of a screenshot show (decoded by the browser itself, no image library needed). */
import { expect, type Locator, type Page } from '@playwright/test';
import { escapeRegExp } from './i18n';

/** Exactly one of the given texts (for getByText). */
export const oneOf = (texts: readonly string[]) => new RegExp(`^(?:${texts.map(escapeRegExp).join('|')})$`);

/** Click with a mouse, tap on a touch screen: the way the visitor of that project would. */
export const press = (target: Locator, touch: boolean, position?: { x: number; y: number }) =>
  touch ? target.tap({ position }) : target.click({ position });

/** Let the page render `count` frames (scroll handlers, tickers, ScrollTrigger). */
export const nextFrames = (page: Page, count = 3) => page.evaluate(n => new Promise<void>(resolve => {
  const step = () => { if (--n <= 0) resolve(); else requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), count);

/** Jump (no smooth scroll) so that `target` sits in the middle of the screen. */
export async function bringIntoView(target: Locator): Promise<void> {
  await target.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }));
  await nextFrames(target.page());
}

/** Jump so that the top edge of `target` is at `fraction` of the screen height (0 = top, 1 = bottom; may be outside). */
export async function placeTop(target: Locator, fraction: number): Promise<void> {
  await target.evaluate((el, f) => {
    // inside a pinned block the element's rect is frozen while pinned: measure from its pin spacer (where it sits unpinned)
    const spacer = el.closest('.pin-spacer'), pinned = spacer?.firstElementChild;
    let top = el.getBoundingClientRect().top + window.scrollY;
    if (spacer && pinned) top = spacer.getBoundingClientRect().top + window.scrollY + (el.getBoundingClientRect().top - pinned.getBoundingClientRect().top);
    window.scrollTo({ top: top - f * window.innerHeight, behavior: 'instant' });
  }, fraction);
  await nextFrames(target.page());
}

/* ---------- layout ---------- */

/** Box of an element in page coordinates (not affected by scrolling) and its text. */
export type Box = { text: string; x: number; y: number; width: number; height: number };

const boxes = (target: Locator, frames: number) => target.evaluateAll((els, frames) => new Promise<Box[] | null>(resolve => {
  const read = (): Box[] => els.map(el => {
    const r = el.getBoundingClientRect();
    return { text: (el.textContent ?? '').trim(), x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height };
  });
  const first = read();
  if (!frames) { resolve(first); return; }
  let left = frames;
  const tick = () => {
    if (--left > 0) { requestAnimationFrame(tick); return; }
    const last = read();
    const moved = last.some((b, i) => Math.abs(b.x - first[i].x) + Math.abs(b.y - first[i].y) + Math.abs(b.width - first[i].width) + Math.abs(b.height - first[i].height) > 0.5);
    resolve(moved ? null : last);
  };
  requestAnimationFrame(tick);
}), frames);

/** Boxes of every element `target` matches, right now. */
export const layoutOf = async (target: Locator): Promise<Box[]> => (await boxes(target, 0))!;

/** Wait until none of the elements moves for a few frames (animations are over), then return their boxes. */
export async function waitForRest(target: Locator, { timeout = 10_000 }: { timeout?: number } = {}): Promise<Box[]> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const resting = await boxes(target, 4);
    if (resting) return resting;
    if (Date.now() > deadline) throw new Error(`waitForRest(): ${target} still moving after ${timeout} ms`);
  }
}

/** Wait until a demo card has been pasted onto the board: fully opaque and no longer moving. */
export async function waitForLanding(card: Locator, { timeout = 10_000 }: { timeout?: number } = {}): Promise<void> {
  await expect(card, 'the card is pasted in (fully opaque)').toHaveCSS('opacity', '1', { timeout });
  await waitForRest(card, { timeout });
}

/** Texts of the boxes in reading order: rows from top to bottom, each row from left to right. */
export function readingOrder(items: Box[], rowTolerance = 10): string[] {
  const rows: Box[][] = [];
  for (const box of [...items].sort((a, b) => a.y - b.y)) {
    const row = rows[rows.length - 1];
    if (row && Math.abs(box.y - row[0].y) < rowTolerance) row.push(box);
    else rows.push([box]);
  }
  return rows.flatMap(row => row.sort((a, b) => a.x - b.x)).map(box => box.text);
}

/** Number of columns the visible boxes form (distinct left edges). */
export const columnCount = (items: Box[]) => new Set(items.filter(b => b.width > 0).map(b => Math.round(b.x))).size;

/** Largest distance any element's centre moved between two layouts of the same elements. */
export const maxShift = (from: Box[], to: Box[]) => Math.max(...to.map((b, i) => Math.hypot(
  b.x + b.width / 2 - (from[i].x + from[i].width / 2),
  b.y + b.height / 2 - (from[i].y + from[i].height / 2),
)));

/* ---------- type ---------- */

/** Weight each element is drawn with: the "wght" axis of a variable font, else font-weight. */
export const weightsOf = (target: Locator): Promise<number[]> => target.evaluateAll(els => els.map(el => {
  const style = getComputedStyle(el);
  const axis = /"wght"\s+(-?[\d.]+)/.exec(style.fontVariationSettings);
  return axis ? Number(axis[1]) : Number(style.fontWeight);
}));

/** Glyph each cut-out letter shows: its text, or the content CSS draws in ::before. */
export const glyphsOf = (target: Locator): Promise<string[]> => target.evaluateAll(els => els.map(el =>
  (el.textContent ?? '').trim() || getComputedStyle(el, '::before').content.replace(/^["']|["']$/g, '')));

/** Whether `read()` answers differently `ms` later, i.e. something is animating right now. */
export async function changesOverTime(page: Page, read: () => Promise<unknown>, ms = 400): Promise<boolean> {
  const before = JSON.stringify(await read());
  await page.waitForTimeout(ms);
  return JSON.stringify(await read()) !== before;
}

/* ---------- pixels ---------- */

export type Pixels = {
  /** share of dark pixels (luminance below 25%) */
  ink: number;
  /** share of light, colourless pixels */
  paper: number;
  /** share of pixels in the site's orange (#FF5A1F) */
  orange: number;
  /** share of pure black pixels */
  black: number;
  /** number of distinct colours (3 bits per channel) */
  colours: number;
  /** average colour of each cell of a 4×4 grid, for comparing two pictures */
  signature: number[][];
};

/** Summarise the pixels of a PNG screenshot (decoded by the page's browser). */
export const pixelsOf = (page: Page, png: Buffer): Promise<Pixels> => page.evaluate(async base64 => {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const { width, height } = bitmap;
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  const data = ctx.getImageData(0, 0, width, height).data;
  const G = 4, cells = Array.from({ length: G * G }, () => [0, 0, 0, 0]);
  const colours = new Set<number>();
  let ink = 0, paper = 0, orange = 0, black = 0;
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const lum = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
    if (lum < 0.25) ink++;
    if (lum > 0.75 && Math.max(r, g, b) - Math.min(r, g, b) < 40) paper++;
    if (r > 200 && g > 50 && g < 140 && b < 90) orange++;
    if (r < 16 && g < 16 && b < 16) black++;
    colours.add((r >> 5) * 64 + (g >> 5) * 8 + (b >> 5));
    const row = Math.min(G - 1, Math.floor((Math.floor(p / width) / height) * G)), col = Math.min(G - 1, Math.floor(((p % width) / width) * G));
    const cell = cells[row * G + col];
    cell[0] += r; cell[1] += g; cell[2] += b; cell[3]++;
  }
  const n = width * height;
  return { ink: ink / n, paper: paper / n, orange: orange / n, black: black / n, colours: colours.size, signature: cells.map(([r, g, b, k]) => [r / k, g / k, b / k]) };
}, png.toString('base64'));

/** How different two pictures look: the largest colour distance between matching grid cells (0…441). */
export const signatureDistance = (a: Pixels, b: Pixels) => Math.max(...a.signature.map((c, i) =>
  Math.hypot(c[0] - b.signature[i][0], c[1] - b.signature[i][1], c[2] - b.signature[i][2])));

/** Screenshot of `target` once it stops changing (two identical shots in a row). */
export async function stillShot(target: Locator, options: Parameters<Locator['screenshot']>[0] = {}, { timeout = 10_000 } = {}): Promise<Buffer> {
  const deadline = Date.now() + timeout;
  let last = await target.screenshot({ scale: 'css', ...options });
  for (;;) {
    await target.page().waitForTimeout(150);
    const shot = await target.screenshot({ scale: 'css', ...options });
    if (shot.equals(last)) return shot;
    if (Date.now() > deadline) throw new Error(`stillShot(): ${target} still changing after ${timeout} ms`);
    last = shot;
  }
}
