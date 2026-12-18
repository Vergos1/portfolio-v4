/* GSAP and the zine effects are NOT in this barrel: they are side-effect modules (plugin registration) that would pull
   the motion library into every chunk that imports anything from here. Motion code imports '@/lib/gsap' and
   '@/lib/zine' directly and is rendered lazily (components/ui/motion-gate). */
export * from './env';
export * from './hover';
export { loadGsap, loadDraggable, loadDrawSVG, loadMatter, type Matter } from './gsap.lazy';
export * from './lenis';
export * from './cats';
export * from './nav';
export * from './jump';
export * from './once';
export * from './theme';
export * from './menu';
export * from './modal';
export { installPress, pressCommit, pressGo, pressArrived, onPressReveal, isPressCovering } from './press';
export type { PressConfig } from './press.state';
export * from './altcha';
export * from './analytics';
export * from './brief';
export * from './video';
