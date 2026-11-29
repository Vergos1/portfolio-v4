'use client';
import { MODAL_OPEN_CLASS, SCROLL_GAP_VAR } from '@/constants';
import { getLenis } from './lenis';
import { isPressCovering } from './press.state';

export function holdForModal(on: boolean): void {
  const root = document.documentElement, lenis = getLenis();
  if (on) {
    root.style.setProperty(SCROLL_GAP_VAR, `${innerWidth - root.clientWidth}px`);
    try { lenis?.stop(); } catch { }
    root.classList.add(MODAL_OPEN_CLASS);
    return;
  }
  root.classList.remove(MODAL_OPEN_CLASS);
  root.style.removeProperty(SCROLL_GAP_VAR);
  if (!isPressCovering()) try { lenis?.start(); } catch { }
}
