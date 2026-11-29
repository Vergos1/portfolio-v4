/* CSS hooks for work-videos.spec.ts only. The preview loops and the film are decorative videos (aria-hidden, no role),
   so they are found by their CSS hook; the cards and the film's button are found by role or by their own hooks.
   Keeping them here means a markup refactor changes this file only. */
import type { Page } from '@playwright/test';

export const videoSel = {
  /** The card of a project on /works (its link to the case). */
  wallCard: (page: Page, slug: string) => page.locator(`.wcard[data-slug="${slug}"]`),
  /** A project page of the home «book» that carries a preview loop. */
  bookPage: (page: Page) => page.locator('#book .pg').filter({ has: page.locator('video.pv') }),
  /** «Next project» at the end of a case. */
  nextCase: (page: Page) => page.locator('#cnext'),
  /** The case film's print in the collage: its poster and the button that opens it in the viewer (found by its role). */
  film: (page: Page) => page.locator('figure.tile.film'),
  /** The film playing in the viewer (a native video with its own controls). */
  viewerFilm: (page: Page) => page.locator('dialog.viewer[open] video'),
};
