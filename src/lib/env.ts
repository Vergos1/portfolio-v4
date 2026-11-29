'use client';
/* Light environment checks, no GSAP: modules on the first screen (theme, cats, press) import these, so the motion
   library stays out of the first-load chunk (it arrives lazily, see gsap.lazy loadGsap). */
export const prefersReduced = () => typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const MOTION_REFRESH = 'zine:refresh';
export const refreshMotion = () => window.dispatchEvent(new Event(MOTION_REFRESH));
export const finePointer = () => typeof window !== 'undefined' && matchMedia('(hover: hover) and (pointer: fine)').matches;
export const onFirstScreen = (el: Element) => el.getBoundingClientRect().top < innerHeight;
export const inPlainView = (el: Element) => el.getBoundingClientRect().top < innerHeight * 0.75;
