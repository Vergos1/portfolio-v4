'use client';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';
import { useGSAP } from '@gsap/react';
import { DEFAULT_DURATION, ZINE_EASE, ZINE_EASE_NAME } from '@/constants';

let done = false;
function registerGsap() {
  if (done || typeof window === 'undefined') return;
  done = true;
  gsap.registerPlugin(useGSAP, ScrollTrigger, CustomEase);
  CustomEase.create(ZINE_EASE_NAME, ZINE_EASE);
  gsap.defaults({ ease: ZINE_EASE_NAME, duration: DEFAULT_DURATION });
}
registerGsap();
if (typeof window !== 'undefined') addEventListener('zine:refresh', () => requestAnimationFrame(() => ScrollTrigger.refresh()));

/**
 * GSAP leaves translate/rotate/scale: none inline on whatever it moves, and inline beats the stylesheet's own use of
 * them (the :hover lift of a taped print). Spread HAND_BACK into an entrance and the transform goes back to the
 * stylesheet when it ends, at once, so the stylesheet's transitions don't replay the tilt. A staggered entrance takes
 * HAND_BACK.clearProps plus HAND_BACK.onComplete in its stagger object (callbacks there run for each element).
 * 1:1 with the prototype's SITE.handBack.
 */
export const HAND_BACK = {
  clearProps: 'transform',
  onComplete(this: gsap.core.Tween) {
    for (const el of this.targets<HTMLElement>()) {
      el.style.transition = 'none';
      void el.offsetWidth; // the cleared transform takes effect now, while the transitions are held
      el.style.removeProperty('transition');
    }
  },
};

export { prefersReduced, finePointer } from './env';

export { gsap, ScrollTrigger, CustomEase, useGSAP };
