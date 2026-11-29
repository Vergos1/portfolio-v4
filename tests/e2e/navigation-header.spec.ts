/* Getting around the site: header links and the current-page marker, the УКР/ENG switch (same page in the other
   language, case pages and the 404 included), the logo (back to the top, easter eggs), the header that slides away
   on scroll, the Kyiv clock, footer links and in-page #anchors (where they land, and that keyboard focus follows,
   with smooth scrolling and with prefers-reduced-motion).
   Expected values come from the app's own data (config NAV / STATIC_PATHS / TIME_ZONE, content PROJECTS, constants,
   messages), and every check is something a visitor sees or uses: address, title, headings, aria-current, focus,
   what is on screen. Scrolling is smoothed by Lenis, so the tests scroll with the mouse wheel (never
   window.scrollTo) and wait for the page to come to rest. */
import type { Locator, Page } from '@playwright/test';
import { NAV, STATIC_PATHS, TIME_ZONE, caseTitle } from '@/config';
import { JUMP_GAP, LOGO_CLICKS, MEME, RAIN_COUNT, TOC_JUMP_OFFSET } from '@/constants';
import { PROJECTS } from '@/content/projects';
import {
  test, expect, allowConsole, failedResource, LOCALES, MESSAGES, path, reducedMotion, sel, setCats, visit, waitForIdle,
  watchRedirectsAndServerErrors, type Locale,
  showPrefs,
} from './support/fixtures';
import { settledTop } from './support/pages.helpers';

type Messages = (typeof MESSAGES)[Locale];
type StaticPath = (typeof STATIC_PATHS)[number];

// several pages per test, and the e2e run shares the machine with other browsers: allow time, never retries
test.describe.configure({ timeout: 90_000 });
/** A client-side page change on a busy machine (the lab page is heavy) can take longer than the default 5 s. */
const NAV_TIMEOUT = 15_000;

/* ---------- pages and what a visitor should find on them ---------- */

/** Any unknown address shows the 404 page; the footer's «broken page» link points here. */
const NOT_FOUND = '/oops';
/** A case address with no project behind it shows the «case missing» page (also a 404). */
const CASE_MISSING = '/works/nope';
/** Addresses that answer 404: arriving at one, Chrome logs the 404 of the document (and of the client router's request). */
const isNotFound = (route: string) => route === NOT_FOUND || route === CASE_MISSING;
/** Case pages (dynamic [slug] route): the first and the last project. */
const CASE_ROUTES = [PROJECTS[0], PROJECTS[PROJECTS.length - 1]].map(p => `/works/${p.slug}`);
/** Fixed labels of the language switch (not translated). */
const LANG_LINK: Record<Locale, string> = { uk: 'УКР', en: 'ENG' };
/** Quick taps on the logo that start the cat shower on a touch screen (header.tsx). */
const RAIN_TAPS = 3;
/**
 * How the visitor's browser scrolls: smoothly (Lenis, the header slides away on the way down) or, with
 * prefers-reduced-motion, at once (no Lenis, the header stays). In-page links have to work either way.
 */
const MOTIONS = ['smooth', 'reduced'] as const;
type Motion = (typeof MOTIONS)[number];
/** Set before visit(): the site reads the preference when it starts. */
const useMotion = (page: Page, motion: Motion) => reducedMotion(page, motion === 'reduced');

const STATIC_TITLES: Record<StaticPath, (m: Messages) => string> = {
  '/': m => m.home.title,
  '/works': m => m.works.title,
  '/about': m => m.about.title,
  '/contact': m => m.contact.title,
  '/lab': m => m.lab.title,
  '/cv': m => m.cv.title,
  '/privacy': m => m.privacy.title,
};
const isStaticPath = (route: string): route is StaticPath => (STATIC_PATHS as readonly string[]).includes(route);

/** Document title of a page, as its generateMetadata builds it. */
function titleOf(locale: Locale, route: string): string {
  const m = MESSAGES[locale];
  if (isStaticPath(route)) return STATIC_TITLES[route](m);
  if (route === NOT_FOUND) return m.notFound.title;
  if (route === CASE_MISSING) return m.case.title;
  const project = PROJECTS.find(p => route === `/works/${p.slug}`);
  if (project) return caseTitle(project[locale].title, project[locale].role, m.common.person.name);
  throw new Error(`titleOf(): no page for ${route}`);
}

/** Translated label of a navigation item (NAV keeps message keys from `common`). */
function navName(locale: Locale, key: string): string {
  const label = (MESSAGES[locale].common as Record<string, unknown>)[key];
  if (typeof label !== 'string') throw new Error(`navName(): common.${key} is not a message`);
  return label;
}

/** Header links a visitor can see: all of them on a desktop; on a 390px phone only the brief link stays (by design). */
const headerLinks = (isMobile: boolean) => NAV.filter(([href]) => !isMobile || href === '/contact');

/** Section a route belongs to: home only on '/', any other section also on its sub-pages (a case page → Work). */
const sectionOf = (route: string) =>
  NAV.map(([href]) => href).find(href => (href === '/' ? route === '/' : route === href || route.startsWith(`${href}/`)));

/** Footer «Pages» column: every main page, then privacy and the deliberately broken link. */
const footerLinks = (locale: Locale) => [
  ...NAV.map(([route, key]) => ({ route, name: navName(locale, key) })),
  { route: '/privacy', name: MESSAGES[locale].common.navPrivacy },
  { route: NOT_FOUND, name: MESSAGES[locale].common.nav404 },
];

/**
 * Order for a walk that starts on the home page and follows every link once: home comes after the others, and
 * the Lab (live physics and WebGL demos, slow on a busy machine) comes last, so nothing is clicked on it.
 */
const walkOrder = <T extends { route: string }>(links: T[]) => [
  ...links.filter(l => l.route !== '/' && l.route !== '/lab'),
  ...links.filter(l => l.route === '/'),
  ...links.filter(l => l.route === '/lab'),
];

/* ---------- locators ---------- */

const header = (page: Page) => page.getByRole('banner');
const footer = (page: Page) => page.getByRole('contentinfo');
const navLink = (page: Page, locale: Locale, key: string) =>
  sel.mainNav(page).getByRole('link', { name: navName(locale, key), exact: true });
const langLink = (page: Page, locale: Locale) => sel.langSwitch(page).getByRole('link', { name: LANG_LINK[locale], exact: true });
const logo = (page: Page, locale: Locale) => {
  const { logo: word, logoZ } = MESSAGES[locale].common;
  return header(page).getByRole('link', { name: `${word} ${logoZ}`, exact: true });
};
/** Element an in-page link points to: its #fragment is part of the URL contract. */
async function anchorTarget(page: Page, link: Locator): Promise<Locator> {
  const href = await link.getAttribute('href');
  expect(href, 'an in-page link').toMatch(/^#./);
  return page.locator(href!);
}

/* ---------- acting and scrolling like a visitor ---------- */

/**
 * The page is hydrated: the header clock, a client component, has started ticking, so every click handler and the
 * smooth scroll are live (they start in the same commit). Unlike waitForIdle() it does not wait for fonts, which
 * these tests do not need and which can stall for many seconds on a machine busy with other browsers.
 */
/**
 * The page is the visitor's: hydrated (the header clock ticks) and the preloader sheet gone. While the sheet is up the
 * first input only takes it away (by design), so a click or a wheel before that would not reach the page.
 */
async function ready(page: Page) {
  await expect(sel.clock(page), 'the page is hydrated').toHaveText(/\d\d:\d\d$/, { timeout: NAV_TIMEOUT });
  await page.waitForFunction(() => {
    const z = document.querySelector('zine-press');
    return !z || z.getAttribute('data-state') === 'idle';
  }, undefined, { timeout: NAV_TIMEOUT });
}

/** Tap on the phone, click with the mouse on the desktop. */
const press = (target: Locator, isMobile: boolean) => (isMobile ? target.tap() : target.click());

type Point = { x: number; y: number };

/** Centre of an element once it is on screen and has stopped moving (the header slides in as the page starts). */
async function centreOf(target: Locator): Promise<Point> {
  await target.scrollIntoViewIfNeeded(); // waits until it is visible and stable
  const box = await target.boundingBox();
  expect(box, 'the element is on screen').not.toBeNull();
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 };
}

/**
 * Quick clicks (taps on the phone) at one point, back to back like a visitor's fast fingers: no checks between
 * them, so a busy machine cannot stretch the series past the site's gesture window.
 */
async function pressAt(page: Page, { x, y }: Point, times: number, isMobile: boolean) {
  for (let i = 0; i < times; i++) await (isMobile ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
}

const scrollOf = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/**
 * Resolves once the page has not moved for 12 frames: Lenis eases every scroll over many frames. Gives up after
 * 15 s so a stalled page fails on the next assertion instead of hanging the test.
 */
const settle = (page: Page) =>
  page.evaluate(() => new Promise<void>(resolve => {
    let last = window.scrollY, still = 0;
    const giveUp = setTimeout(resolve, 15_000);
    const frame = () => {
      still = window.scrollY === last ? still + 1 : 0;
      last = window.scrollY;
      if (still >= 12) { clearTimeout(giveUp); resolve(); } else requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }));

const WHEEL_STEP = 300;

/**
 * Mouse-wheel the page by at least `distance` px (negative = up) and let it come to rest. Lenis smooths the
 * wheel, and on the phone one notch moves fewer CSS pixels, so it measures progress and sends more notches.
 */
async function wheel(page: Page, distance: number) {
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width / 2, height / 2);
  const start = await scrollOf(page), goal = Math.abs(distance), dir = Math.sign(distance);
  let notches = 0, moved = 0;
  while (moved < goal) {
    const perNotch = notches ? moved / notches : WHEEL_STEP;
    const batch = Math.ceil((goal - moved) / perNotch);
    for (let i = 0; i < batch; i++) await page.mouse.wheel(0, dir * WHEEL_STEP);
    notches += batch;
    await settle(page);
    moved = Math.abs((await scrollOf(page)) - start);
    if (moved === 0 || notches > 100) throw new Error(`wheel(${distance}): the page moved only ${moved}px`);
  }
}

/** A visitor scrolls to the element; the native jump is synced into Lenis before anything is clicked. */
async function bringIntoView(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  await settle(page);
}

/** Bottom edge of the header on screen once it has stopped sliding; 0 while it is hidden above the screen. */
const headerBottom = (page: Page) => header(page).evaluate(async el => {
  await Promise.all(el.getAnimations().map(a => a.finished.catch(() => undefined)));
  return Math.max(0, el.getBoundingClientRect().bottom);
});

/**
 * After an in-page jump: the page scrolled and came to rest, and `target` starts near the top of the screen and
 * below the header (a target hidden behind the header, or pushed past the top, is a bad landing). The target's top
 * is read once it stops moving, so an entrance animation still playing on arrival has finished.
 */
async function expectLandedOn(page: Page, target: Locator, from: number, { maxTop }: { maxTop: number }) {
  await expect.poll(() => scrollOf(page), { message: 'the page scrolls' }).not.toBe(from);
  await settle(page);
  const top = await settledTop(target);
  expect(top, 'the target is not scrolled past (its top edge is on screen)').toBeGreaterThanOrEqual(-2);
  expect(top, 'the target starts near the top of the screen').toBeLessThanOrEqual(maxTop);
  expect(top, 'the header does not cover the top of the target').toBeGreaterThanOrEqual(await headerBottom(page) - 1);
}

/* ---------- page expectations ---------- */

/** The visitor is on `route` in `locale`: address, language, title (the 404 views are also recognised by their heading). */
async function expectPage(page: Page, locale: Locale, route: string) {
  const h1 = page.getByRole('heading', { level: 1 });
  await expect(page).toHaveURL(path(locale, route), { timeout: NAV_TIMEOUT });
  await expect(page.locator('html')).toHaveAttribute('lang', locale, { timeout: NAV_TIMEOUT });
  if (route === NOT_FOUND) await expect(h1).toContainText(MESSAGES[locale].notFound.hA, { timeout: NAV_TIMEOUT });
  if (route === CASE_MISSING) await expect(h1).toContainText(MESSAGES[locale].case.missH, { timeout: NAV_TIMEOUT });
  await expect(page).toHaveTitle(titleOf(locale, route), { timeout: NAV_TIMEOUT });
  await expect(h1).toBeVisible();
}

/** Arriving at a 404 page logs its 404 in Chrome's console (the document, and the client router's request for it). */
function allowNotFoundLogs(page: Page, route: string) {
  if (isNotFound(route)) allowConsole(page, ...LOCALES.map(locale => failedResource(path(locale, route))));
}

/** The language switch marks the current language, and only it. */
async function expectLanguage(page: Page, locale: Locale) {
  for (const l of LOCALES) await expect(langLink(page, l)).toHaveAttribute('aria-current', String(l === locale));
}

/** Of the header links the visitor can see, exactly the current section is marked. */
async function expectCurrentSection(page: Page, locale: Locale, route: string, isMobile: boolean) {
  const current = sectionOf(route);
  for (const [href, key] of headerLinks(isMobile)) {
    const link = navLink(page, locale, key);
    if (href === current) await expect(link, `${href} is the current section`).toHaveAttribute('aria-current', 'page');
    else await expect(link, `${href} is not the current section`).not.toHaveAttribute('aria-current', 'page');
  }
}

/* ---------- tests ---------- */

test.describe('header navigation', () => {
  for (const locale of LOCALES) {
    test(`header links open their pages and mark the current one (${locale})`, async ({ page, isMobile }) => {
      const links = headerLinks(isMobile).map(([route, key]) => ({ route, key }));
      await visit(page, locale, '/');
      await ready(page);
      // exactly these links are on screen, in this order (the phone header keeps only the brief link)
      await expect(sel.mainNav(page).getByRole('link')).toHaveText(links.map(({ key }) => navName(locale, key)));
      await expectCurrentSection(page, locale, '/', isMobile);

      for (const { route, key } of walkOrder(links)) {
        await press(navLink(page, locale, key), isMobile);
        await expectPage(page, locale, route);
        await expectCurrentSection(page, locale, route, isMobile);
      }
    });
  }

  test('a case page keeps «Work» marked as the current section', async ({ page, isMobile }) => {
    test.skip(isMobile, 'the phone header shows only the brief link (by design), so there is no Work link to mark');
    for (const route of CASE_ROUTES) {
      await visit(page, 'uk', route);
      await expectCurrentSection(page, 'uk', route, isMobile);
    }
  });
});

test.describe('language switch', () => {
  for (const route of [...STATIC_PATHS, ...CASE_ROUTES, NOT_FOUND, CASE_MISSING]) {
    test(`УКР ⇄ ENG keeps the page: ${route}`, async ({ page, isMobile }) => {
      allowNotFoundLogs(page, route);
      await visit(page, 'uk', route, { status: isNotFound(route) ? 404 : 200 });
      await ready(page);
      await showPrefs(page); // on a phone the switch waits in the menu
      await expectLanguage(page, 'uk');

      // each switch goes straight to the page in the other language: no redirect on the way, no server error
      const detours = watchRedirectsAndServerErrors(page);
      for (const locale of ['en', 'uk'] as const) {
        await showPrefs(page);
        await press(langLink(page, locale), isMobile);
        await expectPage(page, locale, route);
        await showPrefs(page);
        await expectLanguage(page, locale);
        await expectCurrentSection(page, locale, route, isMobile);
      }
      expect(detours, 'redirected or failed responses while switching').toEqual([]);
    });
  }
});

test.describe('logo', () => {
  test('on the home page it scrolls back to the top', async ({ page, isMobile }) => {
    await visit(page, 'uk', '/');
    await ready(page);
    await wheel(page, 1_000);
    await wheel(page, -1); // a visitor scrolls up a little to bring the header back
    expect(await scrollOf(page), 'still far down the page').toBeGreaterThan(500);

    await press(logo(page, 'uk'), isMobile); // a tap waits a moment for a possible triple tap, then scrolls
    await expect.poll(() => scrollOf(page), { message: 'back at the top' }).toBe(0);
    await expect(page).toHaveURL(path('uk', '/'));
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
  });

  test('on any other page it leads home', async ({ page, isMobile }) => {
    await visit(page, 'en', CASE_ROUTES[0]);
    await ready(page);
    await press(logo(page, 'en'), isMobile);
    await expectPage(page, 'en', '/');
  });

  for (const locale of LOCALES) {
    test(`${LOGO_CLICKS.count} quick clicks on the home page show the calm cat (${locale})`, async ({ page, isMobile }) => {
      test.skip(isMobile, 'touch screens: quick taps on the logo start the cat shower instead (tested below)');
      const { logoCalm } = MESSAGES[locale].common;
      await visit(page, locale, '/');
      await ready(page);
      const toast = sel.toast(page), at = await centreOf(logo(page, locale));

      await pressAt(page, at, LOGO_CLICKS.count - 1, isMobile);
      await expect(toast, `${LOGO_CLICKS.count - 1} clicks are not enough`).toBeHidden();
      await pressAt(page, at, 1, isMobile);

      await expect(toast).toBeVisible();
      await expect(toast).toContainText(logoCalm);
      const cat = toast.locator('img');
      await expect(cat).toBeVisible();
      await expect(cat).toHaveAttribute('src', new RegExp(`${MEME.logoCalm}\\.jpg`));
      await expect.poll(() => cat.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), { message: 'the cat picture loads' }).toBe(true);
      await expect(page).toHaveURL(path(locale, '/'));
    });
  }

  test('with the cats off the calm-cat toast keeps its words but shows no cat', async ({ page, isMobile }) => {
    test.skip(isMobile, 'touch screens: quick taps on the logo start the cat shower instead');
    await setCats(page, 'off', { via: 'storage' });
    await visit(page, 'uk', '/');
    await ready(page);
    await expect(sel.catsToggle(page, false)).toBeVisible();

    await pressAt(page, await centreOf(logo(page, 'uk')), LOGO_CLICKS.count, isMobile);
    await expect(sel.toast(page)).toContainText(MESSAGES.uk.common.logoCalm);
    await expect(sel.toast(page).locator('img')).toBeHidden();
  });

  test(`${RAIN_TAPS} quick taps on a touch screen start the cat shower`, async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mouse: quick clicks on the logo show the calm cat instead (tested above)');
    await visit(page, 'uk', '/');
    await ready(page);

    await pressAt(page, await centreOf(logo(page, 'uk')), RAIN_TAPS, isMobile);
    await expect(sel.toast(page)).toContainText(MESSAGES.uk.common.eggToast);
    await expect(sel.catRain(page)).toHaveCount(RAIN_COUNT.touch);
    await expect(sel.catRain(page).first()).toBeVisible();
    await expect(page).toHaveURL(path('uk', '/'));
  });
});

test.describe('header on scroll', () => {
  test('slides away while scrolling down and comes back on scrolling up', async ({ page }) => {
    await visit(page, 'uk', '/');
    await ready(page);
    await expect(header(page)).toBeInViewport({ ratio: 1 });

    await wheel(page, 800);
    await expect(header(page), 'out of sight while reading down the page').not.toBeInViewport({ timeout: 3_000 });

    await wheel(page, -1);
    await expect(header(page), 'back as soon as the visitor scrolls up').toBeInViewport({ ratio: 1 });
  });
});

test.describe('Kyiv clock', () => {
  // a visitor far from Kyiv still sees Kyiv time
  test.use({ timezoneId: 'America/New_York' });

  /** «14:05» in Kyiv at `ms` (24-hour, as the design shows it in both languages). */
  const kyivTime = (ms: number) => {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(ms);
    const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)?.value;
    return `${part('hour')}:${part('minute')}`;
  };

  for (const locale of LOCALES) {
    test(`shows the current time in Kyiv (${locale})`, async ({ page, isMobile }) => {
      test.skip(isMobile, 'the header clock is hidden at 390px by design');
      const { clock: city } = MESSAGES[locale].common;
      await visit(page, locale, '/');
      const clock = sel.clock(page);
      await expect(clock).toHaveText(new RegExp(`^${city} \\d\\d:\\d\\d$`)); // ticking, no longer «--:--»

      const shown = await clock.textContent(), at = Date.now();
      // the minute may turn while the test reads it, and the clock refreshes every 20 s
      const expected = [...new Set([at - 25_000, at, at + 2_000].map(ms => `${city} ${kyivTime(ms)}`))];
      expect(expected).toContain(shown);
    });
  }
});

test.describe('footer', () => {
  for (const locale of LOCALES) {
    test(`links open their pages, the broken one shows the 404 (${locale})`, async ({ page, isMobile }) => {
      allowNotFoundLogs(page, NOT_FOUND);
      await visit(page, locale, '/');
      await ready(page);
      // each link is followed from the footer of the page the previous one opened
      for (const { route, name } of walkOrder(footerLinks(locale))) {
        await press(footer(page).getByRole('link', { name, exact: true }), isMobile);
        await expectPage(page, locale, route);
      }
    });

    test(`the 404 page reached from the footer has its own title, and keeps it (${locale})`, async ({ page, isMobile }) => {
      const m = MESSAGES[locale];
      allowNotFoundLogs(page, NOT_FOUND);
      await visit(page, locale, '/');
      await ready(page);
      await press(footer(page).getByRole('link', { name: m.common.nav404, exact: true }), isMobile);
      await expect(page).toHaveURL(path(locale, NOT_FOUND), { timeout: NAV_TIMEOUT });
      await expect(page.getByRole('heading', { level: 1 })).toContainText(m.notFound.hA, { timeout: NAV_TIMEOUT });
      await expect(page).toHaveTitle(m.notFound.title);
      await waitForIdle(page, { timeout: 45_000 }); // hydrated, prefetches done: nothing may take the title away
      expect(await page.title(), 'the title once the 404 page has settled').toBe(m.notFound.title);
    });
  }

  for (const motion of MOTIONS) {
    test(`«up» takes the visitor back to the top (${motion} scrolling)`, async ({ page, isMobile }) => {
      await useMotion(page, motion);
      await visit(page, 'uk', '/');
      await ready(page);
      const up = footer(page).getByRole('link', { name: MESSAGES.uk.common.up, exact: true });
      await bringIntoView(page, up);

      await press(up, isMobile);
      await expect.poll(() => scrollOf(page), { message: 'back at the top' }).toBe(0);
      await expect(page.getByRole('heading', { level: 1 })).toBeInViewport();
      await expect(header(page), 'keyboard focus goes up with the page, to the header').toBeFocused();
    });
  }
});

test.describe('in-page anchors', () => {
  const skipLink = (page: Page) => page.getByRole('link', { name: MESSAGES.uk.common.skip, exact: true });

  for (const motion of MOTIONS) {
    test(`skip link appears on Tab and leads to the main content, right under the header (${motion} scrolling)`, async ({ page }) => {
      await useMotion(page, motion);
      await visit(page, 'uk', '/');
      await ready(page);
      await expect(skipLink(page), 'tucked away until a keyboard user needs it').not.toBeInViewport();

      await page.keyboard.press('Tab');
      await expect(skipLink(page)).toBeFocused();
      await expect(skipLink(page)).toBeInViewport();

      await page.keyboard.press('Enter');
      const main = page.getByRole('main');
      await expect(main, 'keyboard focus moved to the main content').toBeFocused();
      await settle(page);
      // at the top of the page the content already starts under the header: nothing scrolls it behind the header
      const top = await settledTop(main), bottom = await headerBottom(page);
      expect(top, 'the main content is not behind the header').toBeGreaterThanOrEqual(bottom - 1);
      expect(top, 'the main content starts right under the header').toBeLessThanOrEqual(bottom + JUMP_GAP + 1);
      await expect(skipLink(page), 'tucked away again once it is used').not.toBeInViewport();
    });

    // the motion code (Lenis, the rings, the balls) is a lazy chunk that comes after hydration: the skip link must not
    // wait for it. The chunk with Lenis in it is held back for the whole test
    test(`skip link moves focus to the content before the motion code is in (${motion} scrolling)`, async ({ page }) => {
      await useMotion(page, motion);
      let held = false;
      const asked = new Promise<void>(resolve => {
        void page.route('**/_next/static/chunks/*.js', async route => {
          const res = await route.fetch();
          const body = await res.text();
          if (!body.includes('lenis-smooth')) return route.fulfill({ response: res, body });
          held = true; resolve(); // never answered: the runtime stays out
        });
      });
      await visit(page, 'uk', '/');
      await asked; // asked for only after hydration (useMotionReady), so the page's own handlers are up
      expect(held).toBe(true);
      await page.keyboard.press('Tab');
      await expect(skipLink(page)).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('main'), 'keyboard focus moved to the main content').toBeFocused();
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    });

    test(`after the skip link, Tab continues inside the main content (${motion} scrolling)`, async ({ page }) => {
      await useMotion(page, motion);
      await visit(page, 'uk', '/');
      await ready(page);
      await page.keyboard.press('Tab');
      await expect(skipLink(page)).toBeFocused();
      await page.keyboard.press('Enter');
      await settle(page);

      await page.keyboard.press('Tab');
      await expect(page.getByRole('main').locator(':focus'), 'focus moved past the header into the content').toHaveCount(1);
    });

    test(`«АНКЕТА» ring on the contact page jumps to the brief form (${motion} scrolling)`, async ({ page, isMobile }) => {
      await useMotion(page, motion);
      await visit(page, 'uk', '/contact');
      await ready(page);
      const ring = page.getByRole('link', { name: MESSAGES.uk.contact.ringLabel, exact: true });
      const form = await anchorTarget(page, ring);
      await bringIntoView(page, ring);

      // on a phone the form is still waiting for its entrance (it rises from 80px lower): the jump must not aim there
      const from = await scrollOf(page);
      await press(ring, isMobile);
      await expect(form, 'keyboard focus moved to the form').toBeFocused();
      await expectLandedOn(page, form, from, { maxTop: page.viewportSize()!.height / 3 });
      await expect(form.getByRole('heading', { name: MESSAGES.uk.form.fTitle }), 'the start of the form is on screen').toBeInViewport({ ratio: 1 });
    });

    test(`privacy contents jump to their section (${motion} scrolling)`, async ({ page, isMobile }) => {
      await useMotion(page, motion);
      const m = MESSAGES.uk.privacy;
      await visit(page, 'uk', '/privacy');
      await ready(page);
      const entries = page.getByRole('navigation', { name: m.tocL, exact: true }).getByRole('link');
      await expect(entries).toHaveCount(m.sections.length);

      const i = Math.floor(m.sections.length / 2), [heading] = m.sections[i];
      const entry = entries.nth(i), section = await anchorTarget(page, entry);
      await expect(entry).toContainText(heading);
      await bringIntoView(page, entry);

      const from = await scrollOf(page);
      await press(entry, isMobile);
      await expect(section, 'keyboard focus moved to the section').toBeFocused();
      await expectLandedOn(page, section, from, { maxTop: page.viewportSize()!.height / 3 });
      const top = await settledTop(section);
      expect(Math.abs(top - TOC_JUMP_OFFSET), `the section lands ${TOC_JUMP_OFFSET}px below the top edge (it landed at ${top}px)`).toBeLessThanOrEqual(2);
      await expect(section.getByRole('heading', { level: 2 })).toContainText(heading);
      await expect(section.getByRole('heading', { level: 2 })).toBeInViewport({ ratio: 1 });
    });
  }
});
