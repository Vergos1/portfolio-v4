export type PressKind = 'cover' | 'page' | 'case' | '404';
export type PressNavKind = PressKind | 'lang';
export type PressMode = 'idle' | 'boot' | 'arrive' | 'nav';
export type PressLabelKey = 'home' | 'works' | 'about' | 'contact' | 'lab' | 'cv' | 'privacy' | 'notFound';

export type PressRoute = { kind: PressKind; folio: string; folioKey?: 'lab'; label: PressLabelKey };

export type PressProof = { kind: PressKind; folio: string; label: string };

export type PressCopy = {
  strings: { printing: string; still: string; loading: string; loadingPage: string; cat: string; home: string };
  routes: Record<string, PressProof>;
  cases: Record<string, PressProof>;
};

export type PressMsg = { printing: string; still: string; status: string; cat: string };

export type PressNote = {
  v: 1; kind: PressNavKind; stock: 'paper' | 'orange'; axis: 'x' | 'y'; folio: string; label: string;
  path: string; t0: number; kb: boolean; msg: PressMsg;
  proofKind?: PressKind; from?: string; folioOld?: string; labelOld?: string;
};

export type PressBoot = { mode: 'idle' | 'boot' | 'arrive'; note: PressNote | null; fontsAt: number; t: number };

export type PressMast = {
  words: string[]; top: number; h: number; gap: number;
  w1: { w: number; d: string }; w2: { w: number; d: string; tag: string };
};
export type PressGlyphs = {
  mast: Record<'uk' | 'en', PressMast>;
  stamp: { top: number; h: number; g: Record<string, [number] | [number, string]> };
  words: Record<'uk' | 'en', { built: string; unit: string; misprint: string }>;
};
