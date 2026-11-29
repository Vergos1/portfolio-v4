/* The footer's live speed stamp: the site's own mobile Lighthouse score and LCP (src/content/speed.ts), on every page in
   both languages, server-rendered text linking to the PageSpeed Insights report in a new tab, and never shown below
   SPEED_STAMP_MIN. Which branch runs depends on the data: with a score below the line the stamp must be absent. */
import { SPEED_STAMP_MIN } from '@/constants';
import { SPEED } from '@/content/speed';
import { test, expect, visit, LOCALES, MESSAGES, type Locale } from './support/fixtures';
import { CASE_MISSING, NOT_FOUND, ROUTES } from './support/a11y-motion-layout.helpers';

const shown = SPEED.score >= SPEED_STAMP_MIN;
const TAG: Record<Locale, string> = { uk: 'uk-UA', en: 'en-GB' };
const lcpText = (locale: Locale) => new Intl.NumberFormat(TAG[locale], { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(SPEED.lcp);
const dateText = (locale: Locale) =>
  new Intl.DateTimeFormat(TAG[locale], { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${SPEED.measured}T00:00:00Z`));
const valueText = (locale: Locale) =>
  MESSAGES[locale].common.speedValue.replace('{score}', String(SPEED.score)).replace('{lcp}', lcpText(locale));

for (const locale of LOCALES) {
  test.describe(`speed stamp (${locale})`, () => {
    for (const route of ROUTES) {
      test(`${route}: ${shown ? 'the stamp shows the measured numbers' : `no stamp below ${SPEED_STAMP_MIN}`}`, async ({ page }) => {
        await visit(page, locale, route, { status: route === NOT_FOUND || route === CASE_MISSING ? 404 : 200 });
        const stamp = page.getByRole('contentinfo').locator('[data-speed-stamp]');
        if (!shown) {
          await expect(stamp).toHaveCount(0);
          return;
        }
        await expect(stamp).toBeVisible();
        await expect(stamp).toContainText(MESSAGES[locale].common.speedLead);
        await expect(stamp).toContainText(valueText(locale));
        await expect(stamp).toContainText(dateText(locale));
        await expect(stamp).toHaveAttribute('href', SPEED.url);
        await expect(stamp).toHaveAttribute('target', '_blank');
        await expect(stamp).toHaveAttribute('rel', /noopener/);
        await expect(stamp, 'its name says the link opens a new tab').toHaveAccessibleName(new RegExp(MESSAGES[locale].common.speedNewTab.replace(/[()]/g, '\\$&')));
      });
    }
  });
}

test.describe('speed stamp without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('it is in the server-rendered page', async ({ page }) => {
    await visit(page, 'uk', '/');
    const stamp = page.locator('footer [data-speed-stamp]');
    if (shown) await expect(stamp).toContainText(valueText('uk'));
    else await expect(stamp).toHaveCount(0);
  });
});
