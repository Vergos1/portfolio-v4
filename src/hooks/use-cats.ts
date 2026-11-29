import { useSyncExternalStore } from 'react';
import { MEMES_CHANGE_EVENT, STORAGE_KEYS } from '@/constants';

export const readCats = () => { try { return localStorage.getItem(STORAGE_KEYS.memes) !== 'off'; } catch { return true; } };
const subscribe = (cb: () => void) => {
  window.addEventListener(MEMES_CHANGE_EVENT, cb); window.addEventListener('storage', cb);
  return () => { window.removeEventListener(MEMES_CHANGE_EVENT, cb); window.removeEventListener('storage', cb); };
};

export const writeCats = (on: boolean) => {
  try { localStorage.setItem(STORAGE_KEYS.memes, on ? 'on' : 'off'); } catch { }
  window.dispatchEvent(new Event(MEMES_CHANGE_EVENT));
};

/**
 * Current cats setting for any client component. The server cannot read it and renders «on» (true); with the cats off
 * the inline scripts of constants/storage.ts correct that HTML before the first paint, and this catches up right after
 * hydration.
 */
export const useCats = () => useSyncExternalStore(subscribe, readCats, () => true);
