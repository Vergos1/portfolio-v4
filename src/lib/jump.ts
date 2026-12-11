'use client';
import { HEADER_HIDE_AFTER, HEADER_ID, HEADER_STATIC_MEDIA, JUMP_GAP } from '@/constants';
import { getLenis } from './lenis';

export function layoutTop(el: HTMLElement): number {
  let y = 0;
  for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) y += n.offsetTop;
  return y;
}

function jumpY(target: HTMLElement, offset?: number): number {
  const header = document.getElementById(HEADER_ID);
  if (target === header) return 0;
  let y = layoutTop(target);
  if (offset !== undefined) return Math.max(0, y - offset);
  y -= (header ? parseFloat(getComputedStyle(header).top) || 0 : 0) + JUMP_GAP;
  const headerHides = !!getLenis() && !matchMedia(HEADER_STATIC_MEDIA).matches && y > HEADER_HIDE_AFTER && y > window.scrollY;
  if (header && !headerHides) y -= header.offsetHeight;
  return Math.max(0, y);
}

function focusTarget(el: HTMLElement) {
  if (el.tabIndex < 0 && !el.hasAttribute('tabindex')) {
    el.setAttribute('tabindex', '-1');
    el.addEventListener('blur', () => el.removeAttribute('tabindex'), { once: true });
  }
  el.focus({ preventScroll: true });
}

export function jumpTo(target: HTMLElement, offset?: number) {
  const y = jumpY(target, offset), lenis = getLenis();
  if (lenis) lenis.scrollTo(y);
  else window.scrollTo({ top: y, behavior: 'instant' });
  focusTarget(target);
}

export function bindInPageJumps(): () => void {
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented) return;
    const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
    const id = a?.getAttribute('href')?.slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    jumpTo(target);
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}
