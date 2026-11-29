import type { Film } from './project';

export type CaseMediaKind = 'cover' | 'film' | 'shot' | 'nda';

export type CaseMedia = {
  kind: CaseMediaKind; src: string; w: number; h: number; alt: string; caption: string; open: string; n?: number; film?: Film;
};

export type CaseFilmTexts = {
  play: string; pause: string; replay: string; seek: string; at: string; full: string; mute: string; unmute: string; loading: string; error: string;
};

export type CaseViewerTexts = { close: string; prev: string; next: string; of: string };
