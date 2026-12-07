import type { Locator, Page } from '@playwright/test';

export const labSel = {
  demo: (page: Page, title: string) => page.getByRole('article', { name: title, exact: true }),

  stage: (demo: Locator) => demo.locator('.stage'),

  cutLetters: (scope: Locator) => scope.locator('[data-ch]'),

  magnetLetters: (demo: Locator) => demo.locator('.mag > span'),

  canvas: (demo: Locator) => demo.locator('canvas'),

  confettiCats: (stage: Locator) => stage.locator('img'),

  tilePictures: (demo: Locator) => demo.locator('.stage img'),

  miniBook: (demo: Locator) => demo.locator('.mini'),

  shopFrame: (demo: Locator) => demo.locator('.screen iframe'),
  clsScore: (demo: Locator) => demo.locator('.score'),
  clsNumber: (demo: Locator) => demo.locator('.num .v'),
  screenMarks: (demo: Locator) => demo.locator('.marks'),
  rulerTag: (demo: Locator) => demo.locator('.zr-tag'),
  rulerPens: (demo: Locator) => demo.locator('.zr-pen'),
  splitBars: (demo: Locator) => demo.locator('.rbar'),
  jsCar: (demo: Locator) => demo.locator('.l1 .car'),
  cssCar: (demo: Locator) => demo.locator('.l2 .car'),
  fpsNumber: (demo: Locator) => demo.locator('.fps b'),
  meterCaption: (demo: Locator) => demo.locator('.mcap'),
  metronomes: (demo: Locator) => demo.locator('.metro'),
  metronomeSquares: (demo: Locator) => demo.locator('.metro i b'),
};
