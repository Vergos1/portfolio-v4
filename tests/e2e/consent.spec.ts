/* Google Analytics behind consent: nothing goes to Google before «yes», «no» is remembered, the footer asks again,
   and an event carries nothing personal. A build without analytics shows none of it (every other spec). */
import type { Page } from '@playwright/test';
import { test, expect, visit, waitForIdle, MESSAGES, LOCALES } from './support/fixtures';
import { GA_TEST_KEY } from '@/constants';

async function withAnalytics(page: Page) {
  const asked: string[] = [];
  await page.route(/googletagmanager\.com|google-analytics\.com/, route => {
    asked.push(route.request().url());
    return route.fulfill({ contentType: 'text/javascript', body: '' });
  });
  await page.addInitScript(key => sessionStorage.setItem(key, 'G-TEST00000'), GA_TEST_KEY);
  return asked;
}

const events = (page: Page) => page.evaluate(() => ((window as unknown as { dataLayer?: IArguments[] }).dataLayer ?? [])
  .map(a => Array.from(a)).filter(a => a[0] === 'event').map(a => [a[1], a[2]]));

for (const locale of LOCALES) {
  const t = MESSAGES[locale].common;
  test(`nothing goes to Google before «yes»; then the tag loads and events are sent (${locale})`, async ({ page }) => {
    const asked = await withAnalytics(page);
    await visit(page, locale, '/contact');
    await waitForIdle(page);
    const slip = page.getByRole('complementary', { name: t.consentTitle });
    await expect(slip).toBeVisible();
    expect(asked, 'not a single request before the answer').toEqual([]);

    await slip.getByRole('button', { name: t.consentYes, exact: true }).click();
    await expect(slip).toBeHidden();
    await expect.poll(() => asked.some(u => u.includes('gtag/js?id=G-TEST00000'))).toBe(true);
    await page.locator('[data-copy="c-mail"]').click();
    await expect.poll(() => events(page)).toContainEqual(['contact_copy', { channel: 'email', place: '/contact' }]);
    expect(JSON.stringify(await events(page)), 'no address in any event').not.toContain('@');
  });

  test(`«no» is remembered and the footer's Cookies button asks again (${locale})`, async ({ page }) => {
    const asked = await withAnalytics(page);
    await visit(page, locale, '/about');
    await waitForIdle(page);
    const slip = page.getByRole('complementary', { name: t.consentTitle });
    await slip.getByRole('button', { name: t.consentNo, exact: true }).click();
    await expect(slip).toBeHidden();
    await page.reload();
    await waitForIdle(page);
    await expect(slip).toBeHidden();
    expect(asked).toEqual([]);
    await page.getByRole('button', { name: t.cookies, exact: true }).click();
    await expect(slip).toBeVisible();
  });
}

test('the CV asks nothing', async ({ page }) => {
  await withAnalytics(page);
  await visit(page, 'uk', '/cv');
  await waitForIdle(page);
  await expect(page.getByRole('complementary', { name: MESSAGES.uk.common.consentTitle })).toBeHidden();
});
