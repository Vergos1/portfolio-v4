import type { Page } from '@playwright/test';
import { STORAGE_KEYS, THEME_COLOR } from '@/constants';
import type { Theme } from '@/types';

export { THEME_COLOR };

export const storeTheme = (page: Page, theme: Theme) =>
  page.addInitScript(([key, value]) => { try { localStorage.setItem(key, value); } catch { } }, [STORAGE_KEYS.theme, theme] as const);

export const themeState = (page: Page) => page.evaluate(key => ({
  attr: document.documentElement.getAttribute('data-theme'),
  stored: (() => { try { return localStorage.getItem(key); } catch { return null; } })(),
  meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null,
  paper: getComputedStyle(document.body).backgroundColor,
  ink: getComputedStyle(document.body).color,
}), STORAGE_KEYS.theme);

export const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};
