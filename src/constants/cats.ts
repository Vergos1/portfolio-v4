export const MEMES_PATH = '/memes';

export const MEME = {
  copied: 'm38', catsBack: 'm45', offline: 'm42', loading: 'm49', logoCalm: 'm50', rainReduced: 'm39',
  thanks: 'm46', aboutQa: 'm37', notFound: 'm44', labNerd: 'm47',
} as const;

export const RAIN_POOL = ['m37', 'm39', 'm45', 'm48', 'm49', 'm50', 'm54', 'm55', 'm56', 'm57', 'm58', 'm59', 'm60', 'm61'];
export const RAIN_COUNT = { fine: 12, touch: 8 } as const;
export const RAIN_MS = 12000;

export const ERROR_CAT_STAGES = [
  { from: 1, src: '/memes/m43.jpg', w: 640, h: 640, cap: 'errCap', alt: 'errAlt' },
  { from: 3, src: '/memes/m41.jpg', w: 564, h: 564, cap: 'errCap3', alt: 'errAlt3' },
  { from: 5, src: '/memes/m40.jpg', w: 640, h: 640, cap: 'errCap5', alt: 'errAlt5' },
] as const;

export const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
export const CAT_WORDS = /(кіт|кит|cat)$/;
export const LOGO_CLICKS = { count: 5, windowMs: 2000 } as const;
export const SLOW_LOAD_MS = 2000;
export const TOAST_BOX_ID = 'toastbox';
