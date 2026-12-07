import type { Locator, Page } from '@playwright/test';
import { sel } from './selectors';

export const visualSel = {
  canvases: (page: Page) => page.locator('main canvas'),

  frameMeter: (page: Page) => page.locator('main .meter'),

  processRoute: (page: Page) => page.locator('.steps svg path'),

  processCircles: (page: Page) => page.locator('.steps .stp .n'),
};

export const visualMasks = (page: Page): Locator[] => [
  sel.clock(page),
  sel.rollingBalls(page),
  visualSel.canvases(page),
  visualSel.frameMeter(page),
];
