/* Accessibility, motion and layout: every page, both languages, a desktop and a phone.
   - axe, WCAG 2.1 A/AA: no serious or critical violation, with the cats on and off. Known bugs (A11Y_BUGS in the
     helpers) are left out of the page scans and pinned by their own tests marked test.fail: the suite stays green,
     the bugs stay visible, and any new violation on the same page still fails.
   - The page is never wider than the window: 1440 and 768 px on the desktop, 390 px on the phone.
   - Keyboard: Tab reaches the language switch, the main navigation, the brief form and the cats switch, in page order,
     each on screen with a visible focus mark (the pixels around it change when it takes focus).
   - prefers-reduced-motion: content is on screen at once (nothing waits at opacity 0, scaled away or off the page for
     an animation), nothing moves or fades while scrolling, the rolling balls and the falling labels hold still.
   Expected texts come from the real messages, the page list from the site config and the project data.
   Every test also fails on console errors and uncaught page errors (the `page` fixture). */
import type { Locator, Page } from '@playwright/test';
import { test, expect, DEFAULT_LOCALE, LOCALES, MESSAGES, sel, setCats } from './support/fixtures';
import {
  A11Y_BUGS, ROUTES, STACK_ROUTES,
  boxesOf, briefStops, changesWhileScrolling, describeNode, driftOver, expectVisibleFocus, horizontalOverflow,
  largestShift, minorViolations, open, seriousViolations, settle, stackLabels, stackList, stuckContent, tabTo,
} from './support/a11y-motion-layout.helpers';
import { HIDDEN_UNTIL_USED } from './support/a11y-motion-layout.selectors';

// several page loads per test on a machine shared with other browsers: allow time, never retries
test.describe.configure({ timeout: 90_000 });

/* ---------- axe ---------- */

test.describe('axe, WCAG 2.1 A/AA', () => {
  // axe judges the final state: with reduced motion everything is in place at once (a half-faded element would be misjudged)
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

/* ---------- layout ---------- */

test.describe('no horizontal overflow', () => {
  for (const locale of LOCALES) {
    for (const route of ROUTES) {
      test(`${route} (${locale}) is never wider than the window`, async ({ page, isMobile }) => {
        // the phone at its own width; the desktop as a wide window and as a tablet-sized one
        const windows = isMobile ? [{ width: 390, height: 844 }] : [{ width: 1440, height: 900 }, { width: 768, height: 1024 }];
        for (const size of windows) {
          await page.setViewportSize(size);
          await open(page, locale, route);
          // the intro animations settle first: what counts is the page at rest
          await expect.poll(() => horizontalOverflow(page, size.width), { message: `${size.width}px window`, timeout: 10_000 }).toEqual([]);
        }
      });
    }
  }
});

/* ---------- keyboard ---------- */

test.describe('keyboard', () => {
  for (const locale of LOCALES) {
    const m = MESSAGES[locale];
    const briefForm = (page: Page) =>
      page.locator('form').filter({ has: page.getByRole('heading', { name: m.form.fTitle, exact: true }) });
    const named = async (links: Locator, kind: string): Promise<[string, Locator][]> =>
      Promise.all((await links.all()).map(async (link): Promise<[string, Locator]> => [`the «${(await link.innerText()).trim()}» ${kind}`, link]));

    test(`Tab reaches the language switch, the navigation, the brief and the cats switch, each with a visible focus mark (${locale})`, async ({ page }) => {
      await open(page, locale, '/');
      // on a phone the language switch waits in the menu (mobile-menu.spec.ts walks it there): «Меню» is the stop
      const langLinks = sel.langSwitch(page).getByRole('link');
      const inHeader = await sel.langSwitch(page).isVisible();
      if (inHeader) await expect(langLinks).toHaveCount(LOCALES.length);
      // the narrow header keeps only some links; every link a visitor can see must be reachable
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

      // the switch works from the keyboard as well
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

/* ---------- reduced motion ---------- */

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

  // the motion code does not depend on the language: the default one is enough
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
    // their own roll (inline transforms), not the whole row rolling off below a form (.rolls.away)
    const rolls = () => balls.evaluateAll(els => els.map(el => (el as HTMLElement).style.transform));
    const at = await rolls();
    await page.evaluate(() => scrollBy(0, innerHeight * 2)); // fast scrolling is what pushes them
    await page.waitForTimeout(1_500);
    expect(await rolls(), 'the balls rolled').toEqual(at);
  });
});

/* The same measurements see motion when it is allowed, so the reduced-motion checks above cannot pass by measuring nothing. */
test.describe('with motion allowed (control)', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the balls roll when the page scrolls and the «Чим РІЖУ» labels fall into their box', async ({ page, isMobile }) => {
    await open(page, DEFAULT_LOCALE, '/');
    const balls = isMobile ? null : sel.rollingBalls(page); // phones have no balls
    const ballsAt = balls ? await boxesOf(balls, 'window') : [];
    // the still rows, measured before any scroll: on a tall screen the stack may already be in view after the wheel
    // below, and its labels fall (and land) before a later measurement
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
