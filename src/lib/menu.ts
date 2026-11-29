'use client';
import { MENU_OPEN_CLASS } from '@/constants';
import { getLenis } from './lenis';
import { isPressCovering } from './press.state';

export function holdPage(on: boolean): void {
  document.documentElement.classList.toggle(MENU_OPEN_CLASS, on);
  const lenis = getLenis();
  if (!lenis) return;
  try {
    if (on) lenis.stop();
    else if (!isPressCovering()) lenis.start();
  } catch { }
}

export function inertSiblings(keep: Element[]): () => void {
  const parent = keep[0]?.parentElement;
  if (!parent) return () => {};
  const made = [...parent.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !keep.includes(el) && !el.inert);
  made.forEach(el => { el.inert = true; });
  return () => made.forEach(el => { el.inert = false; });
}
