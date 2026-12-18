'use client';
/**
 * Reacts to a pointer that hovers (mouse, trackpad, pen). A tap fires pointer and mouse events too, and the state it would
 * start stays until the next tap elsewhere, so a finger is ignored, on hybrid devices as well. Returns the cleanup.
 * The only place in src allowed to listen for hovering (tests/e2e/hover-gate.spec.ts).
 */
export function onHover(el: HTMLElement, enter: (e: PointerEvent) => void, leave?: (e: PointerEvent) => void): () => void {
  const over = (e: PointerEvent) => { if (e.pointerType !== 'touch') enter(e); };
  const out = (e: PointerEvent) => { if (e.pointerType !== 'touch') leave?.(e); };
  el.addEventListener('pointerenter', over);
  if (leave) el.addEventListener('pointerleave', out);
  return () => { el.removeEventListener('pointerenter', over); el.removeEventListener('pointerleave', out); };
}
