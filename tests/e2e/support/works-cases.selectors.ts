/* CSS hooks for works-cases.spec.ts only: what roles, names and text cannot reach.
   Shared hooks live in selectors.ts. Keeping these here means a markup refactor changes this file only. */
import type { Page } from '@playwright/test';

export const casesSel = {
  /**
   * The press sheet on its orange stock: what covers the page while «next project» opens the next case (it prints the
   * next case's folio «02/08» and title). Decorative (aria-hidden, no role), so it is found by its hook; it matches only
   * while it is on screen.
   */
  transition: (page: Page) => page.locator('zine-press[data-stock="orange"] .press-frame').filter({ visible: true }),
  /** The title printed on the sheet's black plate. */
  transitionTitle: (page: Page) => page.locator('zine-press .press-plate.press-k .press-label').filter({ visible: true }),
  /** The folio printed on the sheet's black plate. */
  transitionFolio: (page: Page) => page.locator('zine-press .press-plate.press-k .press-folio').filter({ visible: true }),
};
