import { test, expect, LOCALES, MESSAGES, path, sel, showPrefs, visit, waitForIdle } from './support/fixtures';

/* Every test here also fails on any console error or uncaught page error (the `page` fixture). */

for (const locale of LOCALES) {
  const t = MESSAGES[locale];

  test(`home page loads (${locale})`, async ({ page }) => {
    await visit(page, locale);
    await expect(page).toHaveTitle(t.home.title);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await showPrefs(page); // on a phone the switch waits in the menu
    await expect(sel.langSwitch(page).getByRole('link', { name: locale === 'uk' ? 'УКР' : 'ENG' })).toHaveAttribute('aria-current', 'true');
    await expect(sel.catsToggle(page)).toBeVisible();
    await waitForIdle(page); // late errors from hydration and effects still count
  });

  test(`unknown path shows the 404 page (${locale})`, async ({ page }) => {
    await visit(page, locale, '/oops', { status: 404 }); // allows only Chrome's 404 log for this document
    await expect(page.getByRole('heading', { level: 1 })).toContainText(t.notFound.hA);
    await expect(page.getByRole('link', { name: t.notFound.toHome })).toHaveAttribute('href', path(locale, '/'));
    await waitForIdle(page);
  });
}
