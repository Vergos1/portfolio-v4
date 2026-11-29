'use client';
import { isPressCovering, onPressReveal } from '@/lib';
import { useGSAP } from '@/lib/gsap';

export type ContextSafe = <T extends (...args: never[]) => unknown>(fn: T) => T;
/**
 * `late`: the page was already on screen when this motion code arrived (a full load with no sheet up: the motion code
 * comes in lazily after hydration). A first-screen intro would then hide and replay what the visitor already sees, so
 * intros skip what is on the first screen; scroll-driven motion further down plays as usual.
 */
export type RevealInfo = { late: boolean };
type Setup = (contextSafe: ContextSafe, info: RevealInfo) => void | (() => void);
type Options = Parameters<typeof useGSAP>[1];

export function usePressReveal(setup: Setup, opts?: Options) {
  useGSAP((_ctx, contextSafe) => {
    const safe = contextSafe as unknown as ContextSafe;
    const info: RevealInfo = { late: !isPressCovering() };
    let undo: void | (() => void);
    let alive = true;
    const off = onPressReveal(safe(() => { if (alive) undo = setup(safe, info); }));
    return () => { alive = false; off(); if (typeof undo === 'function') undo(); };
  }, opts);
}
