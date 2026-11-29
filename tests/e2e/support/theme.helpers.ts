/* «День / Ніч»: driving and reading the theme the way the site keeps it (html[data-theme], localStorage `theme`). */
import type { Page } from '@playwright/test';
import { STORAGE_KEYS, THEME_COLOR } from '@/constants';
import type { Theme } from '@/types';

export { THEME_COLOR };

/** A visitor who picked `theme` earlier: the choice is in storage before any page of the test loads. */
export const storeTheme = (page: Page, theme: Theme) =>
  page.addInitScript(([key, value]) => { try { localStorage.setItem(key, value); } catch { /* about:blank */ } }, [STORAGE_KEYS.theme, theme] as const);

/** What the page shows and keeps: html[data-theme], the stored choice, the browser colour, the paper under the page. */
export const themeState = (page: Page) => page.evaluate(key => ({
  attr: document.documentElement.getAttribute('data-theme'),
  stored: (() => { try { return localStorage.getItem(key); } catch { return null; } })(),
  meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null,
  paper: getComputedStyle(document.body).backgroundColor,
  ink: getComputedStyle(document.body).color,
}), STORAGE_KEYS.theme);

/** rgb() of a #rrggbb colour, as getComputedStyle prints it. */
export const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};
