import type { Locator, Page } from '@playwright/test';
import { test, expect, DEFAULT_LOCALE, LOCALES, MESSAGES, sel, setCats } from './support/fixtures';
import {
  A11Y_BUGS, ROUTES, STACK_ROUTES,
  boxesOf, briefStops, changesWhileScrolling, describeNode, driftOver, expectVisibleFocus, horizontalOverflow,
  largestShift, minorViolations, open, seriousViolations, settle, stackLabels, stackList, stuckContent, tabTo,
} from './support/a11y-motion-layout.helpers';
import { HIDDEN_UNTIL_USED } from './support/a11y-motion-layout.selectors';

test.describe.configure({ timeout: 90_000 });

test.describe('axe, WCAG 2.1 A/AA', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const locale of LOCALES) {
    for (const route of ROUTES) {
      test(`${route} (${locale}): no serious or critical violations, cats on and off`, async ({ page, makeAxeBuilder }) => {
        const where = { locale, route };
        await open(page, locale, route);
        const catsOn = await makeAxeBuilder().analyze();

        await setCats(page, 'off', { via: 'storage' });
        await page.reload();
        await settle(page);
        await expect(sel.catsToggle(page, false), 'the page is in the cats-off state').toBeAttached();
        const catsOff = await makeAxeBuilder().analyze();

        const minor = [...minorViolations(catsOn), ...minorViolations(catsOff)];
        if (minor.length) test.info().annotations.push({ type: 'axe moderate/minor', description: [...new Set(minor)].join('; ') });
        expect({ catsOn: seriousViolations(catsOn, where), catsOff: seriousViolations(catsOff, where) })
          .toEqual({ catsOn: [], catsOff: [] });
      });
    }
  }

  test.describe('known bugs', () => {
    for (const bug of A11Y_BUGS) {
      for (const { locale, route, cats, desktopOnly } of bug.seenOn) {
        test(`${bug.title} (${route}, ${locale}${cats === 'off' ? ', cats off' : ''})`, async ({ page, makeAxeBuilder, isMobile }) => {
          test.skip(isMobile && !!desktopOnly, desktopOnly);
          test.fail(true, bug.bug);
          if (cats === 'off') await setCats(page, 'off', { via: 'storage' });
          await open(page, locale, route);
          const results = await makeAxeBuilder().withRules([bug.rule]).analyze();
          const hits = results.violations.flatMap(v => v.nodes.filter(node => bug.matches(node, { locale, route })).map(node => describeNode(v, node)));
          expect(hits, bug.title).toEqual([]);
        });
      }
    }
  });
});

test.describe('no horizontal overflow', () => {
  for (const locale of LOCALES) {
    for (const route of ROUTES) {
      test(`${route} (${locale}) is never wider than the window`, async ({ page, isMobile }) => {
        const windows = isMobile ? [{ width: 390, height: 844 }] : [{ width: 1440, height: 900 }, { width: 768, height: 1024 }];
        for (const size of windows) {
          await page.setViewportSize(size);
          await open(page, locale, route);
          await expect.poll(() => horizontalOverflow(page, size.width), { message: `${size.width}px window`, timeout: 10_000 }).toEqual([]);
        }
      });
    }
  }
});

test.describe('keyboard', () => {
  for (const locale of LOCALES) {
    const m = MESSAGES[locale];
    const briefForm = (page: Page) =>
      page.locator('form').filter({ has: page.getByRole('heading', { name: m.form.fTitle, exact: true }) });
    const named = async (links: Locator, kind: string): Promise<[string, Locator][]> =>
      Promise.all((await links.all()).map(async (link): Promise<[string, Locator]> => [`the «${(await link.innerText()).trim()}» ${kind}`, link]));

    test(`Tab reaches the language switch, the navigation, the brief and the cats switch, each with a visible focus mark (${locale})`, async ({ page }) => {
      await open(page, locale, '/');
      const langLinks = sel.langSwitch(page).getByRole('link');
      const inHeader = await sel.langSwitch(page).isVisible();
      if (inHeader) await expect(langLinks).toHaveCount(LOCALES.length);
      const navLinks = sel.mainNav(page).getByRole('link').filter({ visible: true });
      await expect(navLinks.first()).toBeVisible();

      const stops: [string, Locator][] = [
        ...(inHeader ? await named(langLinks, 'language link') : []),
        ...await named(navLinks, 'navigation link'),
        ...(await sel.menuButton(page).isVisible() ? [['the menu button', sel.menuButton(page)] as [string, Locator]] : []),
        ...briefStops(briefForm(page), m, false),
        ['the cats switch', sel.catsToggle(page)],
      ];
      for (const [what, target] of stops) {
        await tabTo(page, target, what);
        await expectVisibleFocus(page, target, what);
      }

      await expect(sel.catsToggle(page, true)).toBeFocused();
      await page.keyboard.press('Space');
      await expect(sel.catsToggle(page, false)).toBeFocused();
    });

    test(`Tab reaches every field of the full brief on /contact, each with a visible focus mark (${locale})`, async ({ page }) => {
      await open(page, locale, '/contact');
      for (const [what, target] of briefStops(briefForm(page), m, true)) {
        await tabTo(page, target, what);
        await expectVisibleFocus(page, target, what);
      }
    });
  }
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const locale of LOCALES) {
    for (const route of ROUTES) {
      test(`${route} (${locale}) shows its content at once and nothing moves while scrolling`, async ({ page }) => {
        await open(page, locale, route);
        expect(await stuckContent(page, HIDDEN_UNTIL_USED), 'content still waiting for an animation').toEqual([]);
        expect(await changesWhileScrolling(page), 'moved, resized or faded while scrolling').toEqual([]);
      });
    }
  }

  for (const route of STACK_ROUTES) {
    test(`the «Чим РІЖУ» labels on ${route} stay in their rows instead of falling`, async ({ page }) => {
      await open(page, DEFAULT_LOCALE, route);
      const labels = stackLabels(page, DEFAULT_LOCALE);
      await expect(labels.first()).toBeVisible();
      const laidOut = await boxesOf(labels);
      await stackList(page, DEFAULT_LOCALE).evaluate(el => el.scrollIntoView({ block: 'center' }));
      expect(await driftOver(labels, laidOut, 1_500), 'px the labels moved from where the page laid them out').toBeLessThanOrEqual(2);
    });
  }

  test('the rolling balls hold still, also while the page scrolls', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones have no balls (the a11y-focus spec checks that)');
    await open(page, DEFAULT_LOCALE, '/');
    const balls = sel.rollingBalls(page);
    expect(await balls.count(), 'the balls are on the page').toBeGreaterThan(0);
    for (const ball of await balls.all()) await expect(ball).toBeVisible();
    const rolls = () => balls.evaluateAll(els => els.map(el => (el as HTMLElement).style.transform));
    const at = await rolls();
    await page.evaluate(() => scrollBy(0, innerHeight * 2));
    await page.waitForTimeout(1_500);
    expect(await rolls(), 'the balls rolled').toEqual(at);
  });
});

test.describe('with motion allowed (control)', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the balls roll when the page scrolls and the «Чим РІЖУ» labels fall into their box', async ({ page, isMobile }) => {
    await open(page, DEFAULT_LOCALE, '/');
    const balls = isMobile ? null : sel.rollingBalls(page);
    const ballsAt = balls ? await boxesOf(balls, 'window') : [];
    const labels = stackLabels(page, DEFAULT_LOCALE);
    const laidOut = await boxesOf(labels);
    await page.mouse.wheel(0, 600);
    if (balls) await expect.poll(async () => largestShift(ballsAt, await boxesOf(balls, 'window')), { message: 'the balls roll' }).toBeGreaterThan(20);
    // the smooth scroll is still easing towards the wheel's target: a jump made now would be taken back by it
    await expect.poll(async () => {
      const y = await page.evaluate(() => scrollY);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      return y === await page.evaluate(() => scrollY);
    }, { message: 'the wheel scroll has come to rest' }).toBe(true);

    await stackList(page, DEFAULT_LOCALE).evaluate(el => el.scrollIntoView({ block: 'center' }));
    await expect.poll(async () => largestShift(laidOut, await boxesOf(labels)), { message: 'the labels fall' }).toBeGreaterThan(20);
  });
});
