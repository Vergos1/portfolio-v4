'use client';
import { STORAGE_KEYS, THEME_CHANGE_EVENT, THEME_COLOR, THEME_DARK_QUERY } from '@/constants';
import type { Theme } from '@/types';
import { prefersReduced } from './env';

const root = () => document.documentElement;

export const currentTheme = (): Theme => (typeof document !== 'undefined' && root().dataset.theme === 'dark' ? 'dark' : 'light');

const stored = (): Theme | null => {
  try { const v = localStorage.getItem(STORAGE_KEYS.theme); return v === 'dark' || v === 'light' ? v : null; } catch { return null; }
};

function paint(theme: Theme) {
  root().dataset.theme = theme;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
  meta.content = THEME_COLOR[theme];
  document.dispatchEvent(new CustomEvent<Theme>(THEME_CHANGE_EVENT, { detail: theme }));
}

export function setTheme(theme: Theme, save: boolean) {
  if (save) try { localStorage.setItem(STORAGE_KEYS.theme, theme); } catch { }
  if (theme === currentTheme()) return;
  if (!prefersReduced() && typeof document.startViewTransition === 'function') document.startViewTransition(() => paint(theme)).ready.catch(() => {});
  else paint(theme);
}

/**
 * Puts html[data-theme] back when it is gone: the УКР/ENG switch remounts the [locale] layout, and React then re-takes <html>
 * with only its own props, dropping what the head script set. Runs in a layout effect, before that first paint.
 */
export function restoreTheme() {
  if (root().dataset.theme) return;
  paint(stored() ?? (matchMedia(THEME_DARK_QUERY).matches ? 'dark' : 'light'));
}

export function followSystemTheme(): () => void {
  const mq = matchMedia(THEME_DARK_QUERY);
  const change = (e: MediaQueryListEvent) => { if (!stored()) setTheme(e.matches ? 'dark' : 'light', false); };
  mq.addEventListener('change', change);
  return () => mq.removeEventListener('change', change);
}

export function onThemeChange(cb: () => void): () => void {
  document.addEventListener(THEME_CHANGE_EVENT, cb);
  return () => document.removeEventListener(THEME_CHANGE_EVENT, cb);
}

export const themeToken = (name: string): string => getComputedStyle(root()).getPropertyValue(`--${name}`).trim();
