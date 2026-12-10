export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_TYPE = 'image/png';

export const OG_COLORS = {
  paper: '#EEEAE1', paper2: '#FBFAF6', ink: '#000000', orange: '#FF5A1F', lime: '#D4FF3A', grey: '#5F5B54',
  tape: 'rgba(233,224,196,0.9)', stamp: '#C03A00', rule: 'rgba(0,0,0,0.06)',
} as const;

export const OG_CUT_FILLS = ['paper2', 'orange', 'ink', 'lime', 'paper2', 'ink', 'lime', 'orange', 'paper2', 'lime'] as const;
export const OG_CUT_TILTS = [-4, 3, -2, 4, -3, 2, -2, 3, -4, 2] as const;

/** The card over a brief in Telegram: lower than a link preview, one short word per kind of work. */
export const BRIEF_CARD_SIZE = { width: 1200, height: 450 } as const;
export const BRIEF_CARD_WORDS = { site: 'САЙТ', shop: 'МАГАЗИН', app: 'СЕРВІС', motion: 'АНІМАЦІЯ', bot: 'БОТ', audit: 'АУДИТ' } as const;

export const OG_FONTS = [
  { name: 'Fixel Display', file: 'FixelDisplay-Black.ttf', weight: 900 },
  { name: 'Fixel Text', file: 'FixelText-Medium.ttf', weight: 500 },
  { name: 'JetBrains Mono', file: 'JetBrainsMono-Bold.ttf', weight: 700 },
] as const;
