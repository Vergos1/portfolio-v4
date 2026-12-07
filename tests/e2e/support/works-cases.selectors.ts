import type { Page } from '@playwright/test';

export const casesSel = {
  transition: (page: Page) => page.locator('zine-press[data-stock="orange"] .press-frame').filter({ visible: true }),
  transitionTitle: (page: Page) => page.locator('zine-press .press-plate.press-k .press-label').filter({ visible: true }),
  transitionFolio: (page: Page) => page.locator('zine-press .press-plate.press-k .press-folio').filter({ visible: true }),
};
