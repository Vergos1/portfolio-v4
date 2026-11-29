'use client';
import type { PressCopy, PressMode, PressMsg, PressNavKind, PressKind } from '@/types';
import { PRESS_EVENT_PREFIX } from '@/constants';
import { now } from './press.motion';
import { pressDom } from './press.dom';

export type PressDest = {
  kind: PressNavKind; folio: string; label: string; slug: string; path: string; msg: PressMsg;
  proofKind?: PressKind; from?: string; to?: string; folioOld?: string; labelOld?: string;
};
export type PressRun = {
  mode: PressMode; kind: PressNavKind; t0: number; axis: 'x' | 'y'; msg: PressMsg; dest?: PressDest; kb?: boolean;
  capped?: boolean; snapped?: boolean; decided?: boolean; dropping?: boolean; done?: boolean; cancelled?: boolean;
  arrived?: boolean;
  dropAnim?: Animation | null; dropEnd?: number; drift?: Animation | null; scrollY?: number; paint?: number;
};
export type PressConfig = {
  push: (href: string, opts: { scroll: boolean }) => void;
  prefetch: (href: string) => void;
  localize: (href: string) => string;
  copy: Record<string, PressCopy>;
  timeZone: string;
  host: string;
};

const EMPTY_MSG: PressMsg = { printing: '', still: '', status: '', cat: '' };
export const S = {
  run: { mode: 'idle', kind: 'cover', t0: 0, axis: 'y', msg: EMPTY_MSG } as PressRun,
  cfg: null as PressConfig | null,
  queue: [] as (() => void)[],
  built: null as number | null,
  builtCbs: [] as ((t: number) => void)[],
  events: [] as [string, Record<string, unknown>][],
  committed: null as string | null,
  popTo: null as string | null,
  started: false,
};
export const emptyMsg = () => ({ ...EMPTY_MSG });

const COVER = ['boot', 'arrive', 'feed', 'wait', 'slow', 'snap', 'stamp'];
export const covering = () => COVER.includes(pressDom().ds.state || 'idle');
export const setState = (s: string) => { pressDom().ds.state = s; };

export function emit(name: string, extra?: Record<string, unknown>) {
  const detail = { t: now(), kind: S.run.kind, mode: S.run.mode, ...extra };
  S.events.push([name, detail]); if (S.events.length > 300) S.events.shift();
  try { document.dispatchEvent(new CustomEvent(PRESS_EVENT_PREFIX + name, { detail })); } catch { }
}
export const report = (e: unknown) => setTimeout(() => { throw e; });

export function onPressReveal(fn: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  if (covering()) {
    S.queue.push(fn);
    return () => { const i = S.queue.indexOf(fn); if (i >= 0) S.queue.splice(i, 1); };
  }
  try { fn(); } catch (e) { report(e); }
  return () => {};
}
export const isPressCovering = () => typeof window !== 'undefined' && covering();
/**
 * Each gated callback runs as its own task: the drop has already started on the compositor, the page's intro setup
 * stays the page's own long task, and input in between is not blocked.
 */
export function reveal() {
  emit('reveal');
  S.queue.splice(0).forEach(fn => setTimeout(() => { try { fn(); } catch (e) { report(e); } }, 0));
}

export function markBuilt() {
  if (S.built != null) return;
  S.built = now();
  S.builtCbs.splice(0).forEach(fn => { try { fn(S.built!); } catch (e) { report(e); } });
}
export const whenBuilt = (fn: (t: number) => void) => { if (S.built != null) fn(S.built); else S.builtCbs.push(fn); };
