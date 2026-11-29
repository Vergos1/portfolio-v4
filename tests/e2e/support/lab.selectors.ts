/* Lab page hooks that roles, names and texts cannot express: the live area of a demo card, the
   cut-out and magnet letters (their glyphs are drawn by CSS), canvases and decorative pictures (alt="").
   Every CSS hook of tests/e2e/lab.spec.ts lives here, so a markup refactor of /lab changes this file only. */
import type { Locator, Page } from '@playwright/test';

export const labSel = {
  /** One demo card, found by its heading (<article aria-labelledby>). */
  demo: (page: Page, title: string) => page.getByRole('article', { name: title, exact: true }),

  /* ---------- CSS hooks: no role or accessible name to rely on ---------- */

  /** The live area of a demo card, where the demo itself runs. */
  stage: (demo: Locator) => demo.locator('.stage'),

  /** Cut-out letters, one element per glyph; the glyph is drawn by CSS from data-ch. */
  cutLetters: (scope: Locator) => scope.locator('[data-ch]'),

  /** Letters of the variable-weight word, each with its own weight (aria-hidden; the word is read once from a copy). */
  magnetLetters: (demo: Locator) => demo.locator('.mag > span'),

  /** Drawing surface of a canvas demo (halftone, WebGL). */
  canvas: (demo: Locator) => demo.locator('canvas'),

  /** Cat stickers dropped into the label confetti (decorative, alt=""). */
  confettiCats: (stage: Locator) => stage.locator('img'),

  /** Project pictures on the tiles of the Flip grid (decorative, alt=""). */
  tilePictures: (demo: Locator) => demo.locator('.stage img'),

  /** The mini book of the page-turn demo. */
  miniBook: (demo: Locator) => demo.locator('.mini'),

  /* ---------- demos 8–10: speed as a visitor feels it ---------- */

  /** Demo 8: the client's product page in the phone (an inert iframe, aria-hidden: the tap layer above it is the button). */
  shopFrame: (demo: Locator) => demo.locator('.screen iframe'),
  /** Demo 8: the score card; data-cls is the browser's score, data-result what the tap hit (hit, sub, miss, none). */
  clsScore: (demo: Locator) => demo.locator('.score'),
  /** Demo 8: the big CLS number. */
  clsNumber: (demo: Locator) => demo.locator('.num .v'),
  /** Demo 8: marks on the phone screen (aria-hidden, their meaning is in the notes). */
  screenMarks: (demo: Locator) => demo.locator('.marks'),
  /** Demos 8 and 9: the zone ruler's black tag and pencil ticks (the ruler itself is role="img"). */
  rulerTag: (demo: Locator) => demo.locator('.zr-tag'),
  rulerPens: (demo: Locator) => demo.locator('.zr-pen'),
  /** Demo 9: the split bars of the receipt lines (aria-hidden: each line has the split as text). */
  splitBars: (demo: Locator) => demo.locator('.rbar'),
  /** Demo 10: the labels on the road (aria-hidden): GSAP in the shared lane, CSS in the bus lane. */
  jsCar: (demo: Locator) => demo.locator('.l1 .car'),
  cssCar: (demo: Locator) => demo.locator('.l2 .car'),
  /** Demo 10: the frames-per-second number of the meter (its words stand next to it). */
  fpsNumber: (demo: Locator) => demo.locator('.fps b'),
  /** Demo 10: the caption under the meter (with reduced motion it explains the punch strip). */
  meterCaption: (demo: Locator) => demo.locator('.mcap'),
  /** Demo 10, reduced motion: the two metronomes (aria-hidden) and the squares that blink. */
  metronomes: (demo: Locator) => demo.locator('.metro'),
  metronomeSquares: (demo: Locator) => demo.locator('.metro i b'),
};
