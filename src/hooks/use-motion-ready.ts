'use client';
import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * False on the server and during hydration, true right after it (React re-renders when the client snapshot differs
 * from the server one) and at once on later client navigations. Motion components render only then: their code (GSAP,
 * Lenis, Matter) is fetched as a lazy chunk after the page is painted instead of with it (the *.lazy.tsx gates,
 * next/dynamic with ssr: false).
 */
export function useMotionReady(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
