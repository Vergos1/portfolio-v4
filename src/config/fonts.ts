import localFont from 'next/font/local';
import { JetBrains_Mono } from 'next/font/google';

/* Self-hosted faces are subsets of design/source-assets/fonts (latin + cyrillic + the copy's symbols), cut by
   scripts/subset-fonts.py: same outlines and metrics, a third lighter. Every face a page sets is preloaded (all display:
   swap, none blocks the paint): unpreloaded, Dela and the serif were found only at the first layout and fetched after
   the stylesheets, one round trip later. Only the lab's variable Fixel is left to its page. */

/* Fixel by MacPaw (SIL OFL 1.1), Ukrainian type family. */
const fixelDisplay = localFont({
  src: '../assets/fonts/FixelDisplay-Black.woff2', weight: '900', display: 'swap', variable: '--font-fixel-display',
});
const fixelText = localFont({
  src: [
    { path: '../assets/fonts/FixelText-Regular.woff2', weight: '400' },
    { path: '../assets/fonts/FixelText-Medium.woff2', weight: '500' },
  ],
  display: 'swap', variable: '--font-fixel-text',
});
/** Variable Fixel (wght 100–900), for kinetic type in the lab. Not preloaded: next/font preloads a face on every page of
    the layout that declares it, and only /lab sets this one (below its first screen). */
const fixelVariable = localFont({
  src: '../assets/fonts/FixelVariable.woff2', weight: '100 900', display: 'swap', variable: '--font-fixel-variable', preload: false,
});

/* Dela Gothic One (SIL OFL 1.1) for the stamps and the logo (first screen, every page). A Japanese face: from
   next/font/google it brought ~120 @font-face rules into the render-blocking CSS; self-hosted as one latin + cyrillic file. */
const dela = localFont({
  src: '../assets/fonts/DelaGothicOne-Regular.woff2', weight: '400', display: 'swap', variable: '--font-dela',
});
/* header nav and the hero's meta row: unpreloaded, its swap shifted the hero (CLS) */
const mono = JetBrains_Mono({ weight: ['500', '700'], subsets: ['cyrillic', 'latin'], display: 'swap', variable: '--font-mono' });
/* Source Serif 4 (SIL OFL 1.1) keeps its optical-size axis, as the prototype loads it (opsz 8..60): body text gets the
   narrower text cut. The site sets it only at 400, so the weight axis is pinned there (scripts/subset-fonts.py): one
   81 KB file instead of the 212 KB of Google's variable latin + cyrillic slices.
   Not preloaded: the serif is body copy below the first screen almost everywhere (the lab's first card is the only
   first-screen use), and a preload put its 81 KB ahead of the largest paint on every page. Its metric-matched fallback
   (adjustFontFallback) keeps the swap from moving text. */
const sourceSerif = localFont({
  src: '../assets/fonts/SourceSerif4-Regular-opsz.woff2', weight: '400', style: 'normal', display: 'swap',
  variable: '--font-serif', adjustFontFallback: 'Times New Roman', preload: false,
});

export const fontVars = [fixelDisplay, fixelText, fixelVariable, dela, mono, sourceSerif].map(f => f.variable).join(' ');
