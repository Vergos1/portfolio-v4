/* Hooks for visual.spec.ts only: the parts of a page that change from one load to the next and are masked
   in screenshots, and the drawings the spec measures. Each one is decorative (aria-hidden, no role or name), so it
   is found by its CSS hook. Keeping them here means a markup refactor changes this file only. Shared hooks (the clock,
   the rolling balls) live in selectors.ts. */
import type { Locator, Page } from '@playwright/test';
import { sel } from './selectors';

export const visualSel = {
  /** Drawing surfaces of the lab demos (halftone on Canvas 2D, ripples on WebGL, the frame meter on Canvas 2D). */
  canvases: (page: Page) => page.locator('main canvas'),

  /** The lab's frame meter (demo 10): it measures this machine's frames while a full-page capture shows the card. */
  frameMeter: (page: Page) => page.locator('main .meter'),

  /** Hand-drawn route of «Як працюю» on the home page: an SVG path the script lays through the step circles. */
  processRoute: (page: Page) => page.locator('.steps svg path'),

  /** Numbered circles of the process steps, in order (the route starts in the first and ends in the last). */
  processCircles: (page: Page) => page.locator('.steps .stp .n'),
};

/**
 * Everything masked in a full-page screenshot. Locators that match nothing on a page are simply ignored.
 * Not masked on purpose: stickers and cut-out letters (their tilts are declared or seeded in the markup), and the
 * Dymo label stack (home, about), which is a still list with reduced motion.
 */
export const visualMasks = (page: Page): Locator[] => [
  sel.clock(page), // «Київ 14:05» changes every minute (hidden at 390 px, then there is nothing to mask)
  sel.rollingBalls(page), // driven by scroll speed, parked at the left with reduced motion
  visualSel.canvases(page),
  visualSel.frameMeter(page), // live numbers of the frame meter (frames per second, the longest frame)
];
