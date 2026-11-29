'use client';
import type Lenis from 'lenis';

let instance: Lenis | null = null;
export const setLenis = (l: Lenis | null) => { instance = l; };
export const getLenis = () => instance;
let afterNativeReset: (() => void) | null = null;
export const onNativeScrollReset = (fn: (() => void) | null) => { afterNativeReset = fn; };

export function resetScroll(): void {
  instance?.scrollTo(0, { immediate: true, force: true });
  if (window.scrollY === 0) return;
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  afterNativeReset?.();
}
