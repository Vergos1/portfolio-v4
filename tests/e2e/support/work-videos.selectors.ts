import type { Page } from '@playwright/test';

export const videoSel = {
  wallCard: (page: Page, slug: string) => page.locator(`.wcard[data-slug="${slug}"]`),
  // the first project with a preview video (Ionov); Vault has one too
  bookPage: (page: Page) => page.locator('#book .pg').filter({ has: page.locator('video.pv') }).first(),
  nextCase: (page: Page) => page.locator('#cnext'),
  film: (page: Page) => page.locator('figure.tile.film'),
  viewerFilm: (page: Page) => page.locator('dialog.viewer[open] video'),
};
