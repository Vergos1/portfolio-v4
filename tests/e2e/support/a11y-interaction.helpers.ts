/* Helpers for a11y-interaction.spec.ts: contrast where axe cannot measure it (placeholder text, text under a layer
   that lets clicks through), worked out from the colours the browser computes. */
import type { Locator } from '@playwright/test';

/**
 * Contrast ratio (WCAG 2.x relative luminance) of the text of `target`, or of its ::placeholder, against the colour
 * under it: the backgrounds of the element and its ancestors, laid over each other up to the first opaque one
 * (white if none is). For text on flat colour only: pictures and gradients under the text are not taken into account.
 */
export const textContrast = (target: Locator, pseudo?: '::placeholder'): Promise<number> =>
  target.evaluate((el, pseudo) => {
    type Rgba = [number, number, number, number];
    const parse = (css: string): Rgba => {
      const [r = 0, g = 0, b = 0, a = 1] = (css.match(/[\d.]+/g) ?? []).map(Number);
      return [r, g, b, css.startsWith('rgba') ? a : 1];
    };
    const over = (top: Rgba, under: Rgba): Rgba => {
      const a = top[3] + under[3] * (1 - top[3]);
      if (!a) return [0, 0, 0, 0];
      const mix = (i: number) => (top[i] * top[3] + under[i] * under[3] * (1 - top[3])) / a;
      return [mix(0), mix(1), mix(2), a];
    };
    let bg: Rgba = [0, 0, 0, 0];
    for (let n: Element | null = el; n && bg[3] < 1; n = n.parentElement) bg = over(bg, parse(getComputedStyle(n).backgroundColor));
    bg = over(bg, [255, 255, 255, 1]);
    const text = getComputedStyle(el, pseudo ?? null);
    const fgRaw = parse(text.color);
    const fade = pseudo ? Number(text.opacity || 1) : 1; // a placeholder can be faded on its own (Firefox does by default)
    const fg = over([fgRaw[0], fgRaw[1], fgRaw[2], fgRaw[3] * fade], bg);
    const luminance = ([r, g, b]: Rgba) => {
      const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  }, pseudo);
