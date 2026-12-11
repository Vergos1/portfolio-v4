export const CASE_PROOFS_MAX_NAMED = 4;
export const CASE_PROOFS_NARROW = 1000;

export const CASE_COVER_SIZES = '(max-width: 1000px) 92vw, (max-width: 1700px) 52vw, 900px';
export const caseTileSizes = (span: number, whole: boolean) =>
  `(max-width: ${CASE_PROOFS_NARROW}px) ${whole ? 92 : 46}vw, (max-width: 2400px) ${Math.round(span * 7.7)}vw, ${Math.round(span * 190)}px`;
export const CASE_NDA_SIZES = '(max-width: 640px) 92vw, (max-width: 1000px) 46vw, 31vw';
export const CASE_VIEWER_SIZES = '(max-width: 1600px) 100vw, 1600px';

export const CASE_SWIPE = { min: 50, ratio: 1.4 } as const;
export const CASE_VIEWER_MOTION = { open: 0.5, slide: 0.35, slideX: 60, close: 0.3, closeY: 40, closeRotate: 3, closeScale: 0.96 } as const;
export const FILM_SEEK_STEP = 5;

export const CASE_FIXTURES_ENV = 'CASE_FIXTURES';

export const CASE_TITLE_MAX = 60;
export const META_DESC_MAX = 160;
