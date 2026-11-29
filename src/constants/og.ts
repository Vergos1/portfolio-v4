export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_TYPE = 'image/png';

export const OG_COLORS = {
  paper: '#EEEAE1', paper2: '#FBFAF6', ink: '#000000', orange: '#FF5A1F', lime: '#D4FF3A', grey: '#5F5B54',
  tape: 'rgba(233,224,196,0.9)', stamp: '#C03A00', rule: 'rgba(0,0,0,0.06)',
} as const;

export const OG_CUT_FILLS = ['paper2', 'orange', 'ink', 'lime', 'paper2', 'ink', 'lime', 'orange', 'paper2', 'lime'] as const;
export const OG_CUT_TILTS = [-4, 3, -2, 4, -3, 2, -2, 3, -4, 2] as const;

export const OG_FONTS = [
  { name: 'Fixel Display', file: 'src/assets/fonts/og/FixelDisplay-Black.ttf', weight: 900 },
  { name: 'Fixel Text', file: 'src/assets/fonts/og/FixelText-Medium.ttf', weight: 500 },
  { name: 'JetBrains Mono', file: 'src/assets/fonts/og/JetBrainsMono-Bold.ttf', weight: 700 },
] as const;
