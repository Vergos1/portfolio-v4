import type MatterJS from 'matter-js';

export type Matter = typeof MatterJS;

function lazy<T>(load: () => Promise<T>): () => Promise<T> {
  let p: Promise<T> | null = null;
  return () => (p ??= load().catch(e => { p = null; throw e; }));
}

export const loadGsap = lazy(() => import('./gsap'));

export const loadDraggable = lazy(async () => {
  const { gsap } = await loadGsap();
  const [{ Draggable }, { InertiaPlugin }] = await Promise.all([import('gsap/Draggable'), import('gsap/InertiaPlugin')]);
  gsap.registerPlugin(Draggable, InertiaPlugin);
  return Draggable;
});

export const loadDrawSVG = lazy(async () => {
  const { gsap } = await loadGsap();
  const { DrawSVGPlugin } = await import('gsap/DrawSVGPlugin');
  gsap.registerPlugin(DrawSVGPlugin);
  return DrawSVGPlugin;
});

export const loadMatter = lazy(async (): Promise<Matter> => (await import('matter-js')).default);
