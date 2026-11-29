/* Routes and SEO.
   Every page answers 200 in both languages and tells visitors, assistive tech and search engines the right things:
   html[lang], title, description, exactly one h1, canonical + hreflang, valid JSON-LD, text alternatives for images.
   Unknown paths answer 404 with the site's 404 page (an unknown case with the «case missing» page), drawn on the server
   like any other page; the УКР/ENG links lead straight to the page in each language; no response sets a cookie;
   sitemap.xml and robots.txt describe the same set of pages.
   Expected values come from the real messages, project data and site config, never from the rendered page.
   Two views of every page: the browser after hydration (both projects) and the server HTML with JavaScript off
   (what a crawler gets; viewport-independent, so desktop only). Every test also fails on console errors (the `page` fixture). */
import type { BrowserContext, Page } from '@playwright/test';
import { SITE_NAME, SITE_URL, caseTitle } from '@/config';
import { projectsFor } from '@/content/projects';
import {
  test, expect, path, sel, visit, waitForIdle, watchRedirectsAndServerErrors,
  DEFAULT_LOCALE, LOCALES, MESSAGES, type Locale,
  showPrefs,
} from './support/fixtures';

/* Time budgets. A page normally settles in ~2 s, but the first request for each image size makes the server encode
   AVIF/WebP, which takes many seconds on a busy machine (cold image cache, parallel workers). The budgets absorb that;
   the assertions stay as strict. */
test.describe.configure({ timeout: 90_000 });
const IDLE = { timeout: 45_000 };
/** A page change on a busy machine (a client-side one, or the full load that a 404 gets) can take longer than 5 s. */
const NAV_TIMEOUT = 15_000;

/* ---------- expected pages ---------- */

/** What a page must say about itself. */
type PageSpec = {
  route: string;
  title: string;
  description: string;
  /** The text of the only h1 as search engines read it. Compared case-insensitively: cut-out words are capitals on screen. */
  h1: string;
  /** JSON-LD of the page (the WebSite of the uk home page is checked on its own): @type → fields to check. */
  ld: Partial<Record<'Person' | 'ProfilePage' | 'CreativeWork' | 'FAQPage' | 'BreadcrumbList', { name?: string; url?: string; questions?: string[]; trail?: string[] }>>;
};

/** Public address of a page: the production origin plus the locale URL contract (uk at the root, en under /en). */
const absUrl = (locale: Locale, route: string) => new URL(path(locale, route), SITE_URL).href;
/** Address of a page's link preview picture: always with the locale (it is a route of app/[locale]), never redirected. */
const ogImagePath = (locale: Locale, route: string) => `/${locale}${route === '/' ? '' : route}/opengraph-image/og`;
/** One spelling per URL (https://yanchuk.dev and https://yanchuk.dev/ are the same page); a relative URL shows up as invalid. */
const norm = (url: string) => {
  try { return new URL(url).href; } catch { return `invalid absolute URL: ${url}`; }
};

/** Every indexable page in a locale: the static pages plus one case page per project in src/content/projects. */
function pagesFor(locale: Locale): PageSpec[] {
  const m = MESSAGES[locale];
  const both = ({ hA, hB }: { hA: string; hB: string }) => `${hA} ${hB}`;
  return [
    { route: '/', title: m.home.title, description: m.home.desc, h1: m.home.h1Label, ld: { Person: { name: m.common.person.name } } },
    { route: '/works', title: m.works.title, description: m.works.desc, h1: both(m.works), ld: {} },
    ...projectsFor(locale).map((p): PageSpec => ({
      route: `/works/${p.slug}`,
      title: caseTitle(p.title, p.role, m.common.person.name),
      description: p.short,
      h1: p.title,
      ld: {
        CreativeWork: { name: p.title, url: absUrl(locale, `/works/${p.slug}`) },
        BreadcrumbList: { trail: [absUrl(locale, '/'), absUrl(locale, '/works'), absUrl(locale, `/works/${p.slug}`)] },
      },
    })),
    { route: '/about', title: m.about.title, description: m.about.desc, h1: both(m.about), ld: { ProfilePage: { name: m.common.person.name, url: absUrl(locale, '/about') } } },
    {
      route: '/contact', title: m.contact.title, description: m.contact.desc, h1: `${m.contact.hB} ${m.contact.hA}`,
      ld: { FAQPage: { questions: m.contact.faq.map(qa => String(qa[0])) } },
    },
    { route: '/lab', title: m.lab.title, description: m.lab.desc, h1: m.lab.hA + m.lab.hBLabel, ld: {} },
    {
      route: '/cv', title: m.cv.title, description: m.cv.desc, h1: `${m.cv.hA} ${m.cv.hBLabel}`,
      ld: { ProfilePage: { name: m.common.person.name, url: absUrl(locale, '/cv') } },
    },
    { route: '/privacy', title: m.privacy.title, description: m.privacy.desc, h1: both(m.privacy), ld: {} },
  ];
}

/* ---------- 404 pages ---------- */

/** Which 404 an address gets: the site's 404 page (404.html) or, for an unknown case, «case missing» (case.html #cmiss). */
type NotFoundKind = 'page' | 'case';

/**
 * Addresses no page lives at, in both languages: a mistyped page, an unknown case (its route pattern exists, the slug
 * does not), and a file-like address with a dot, which never reaches the proxy (/old-page.html, /en/old-page.html).
 */
const NOT_FOUND_ROUTES: readonly { route: string; kind: NotFoundKind }[] = [
  { route: '/oops', kind: 'page' },
  { route: '/works/nope', kind: 'case' },
  { route: '/old-page.html', kind: 'page' },
];

/** What a 404 page in a locale must say and offer: title, description, its only h1, the links in <main>. */
function notFoundPage(locale: Locale, kind: NotFoundKind) {
  const m = MESSAGES[locale];
  if (kind === 'case') {
    return {
      title: m.case.title, description: m.case.desc, h1: `${m.case.missH} ${m.case.missCut}`,
      links: [{ name: m.case.missBtn, route: '/works' }],
    };
  }
  const t = m.notFound;
  return {
    title: t.title, description: t.desc, h1: `${t.hA} ${t.hB}`,
    links: [{ name: t.toHome, route: '/' }, { name: t.toWorks, route: '/works' }, { name: t.toForm, route: '/contact' }],
  };
}

/** Every 404 address of the site in a locale, with what it must show. */
const notFoundPagesFor = (locale: Locale) =>
  NOT_FOUND_ROUTES.map(({ route, kind }) => ({ route, kind, url: path(locale, route), want: notFoundPage(locale, kind) }));

/* ---------- reading a page ---------- */

/** Everything a crawler reads in <head>, plus html[lang]. Works with JavaScript on or off. */
const readHead = (page: Page) => page.evaluate(() => {
  const attrs = (selector: string, name: string) => [...document.querySelectorAll(selector)].map(el => el.getAttribute(name) ?? '');
  return {
    lang: document.documentElement.getAttribute('lang'),
    title: document.title,
    descriptions: attrs('meta[name="description"]', 'content'),
    robots: attrs('meta[name="robots"]', 'content'),
    canonicals: attrs('link[rel="canonical"]', 'href'),
    alternates: [...document.querySelectorAll('link[rel="alternate"][hreflang]')]
      .map(el => [el.getAttribute('hreflang') ?? '', el.getAttribute('href') ?? ''] as [string, string]),
    twitter: Object.fromEntries([...document.querySelectorAll('meta[name^="twitter:"]')]
      .map(el => [el.getAttribute('name') ?? '', el.getAttribute('content') ?? ''])) as Record<string, string | undefined>,
    og: Object.fromEntries([...document.querySelectorAll('meta[property^="og:"]')]
      .map(el => [el.getAttribute('property') ?? '', el.getAttribute('content') ?? ''])) as Record<string, string | undefined>,
    jsonLd: [...document.querySelectorAll('script[type="application/ld+json"]')].map(el => el.textContent ?? ''),
  };
});
type Head = Awaited<ReturnType<typeof readHead>>;

/** meta robots says «do not index» (noindex, or none = noindex + nofollow). */
const isNoindex = (head: Head) =>
  head.robots.some(content => content.split(',').map(d => d.trim().toLowerCase()).some(d => d === 'noindex' || d === 'none'));

/** hreflang → URL of an HTTP Link header (next-intl announces the language versions there too). */
function linkHeaderAlternates(header: string | null): [string, string][] {
  if (!header) return [];
  return header.split(/,\s*(?=<)/).flatMap(entry => {
    const url = /^\s*<([^>]*)>/.exec(entry)?.[1];
    const params = Object.fromEntries([...entry.matchAll(/;\s*([\w-]+)\s*=\s*"?([^";]*)"?/g)].map(m => [m[1].toLowerCase(), m[2]]));
    return url && params.rel === 'alternate' && params.hreflang ? [[params.hreflang, url] as [string, string]] : [];
  });
}

/* ---------- checks ---------- */

/** One h1 on the page (hidden ones count too), visible, with the page's headline. */
async function expectOneH1(page: Page, text: string, timeout?: number) {
  const h1 = page.getByRole('heading', { level: 1, includeHidden: true });
  await expect(h1, 'exactly one h1 on the page').toHaveCount(1, { timeout });
  await expect(h1, 'the h1 is on screen').toBeVisible({ timeout });
  await expect(h1, 'the h1 is the page headline').toHaveText(text, { ignoreCase: true, timeout });
}

/** The page's language versions: uk and en (each once), x-default (if any) on the default language. */
function expectAlternates(alternates: [string, string][], route: string, where: string) {
  const got = Object.fromEntries(alternates.map(([lang, href]) => [lang, norm(href)]));
  expect(Object.keys(got).length, `${where}: one alternate per hreflang`).toBe(alternates.length);
  const want: Record<string, string> = Object.fromEntries(LOCALES.map(l => [l, absUrl(l, route)]));
  if ('x-default' in got) want['x-default'] = absUrl(DEFAULT_LOCALE, route);
  expect(got, `${where}: hreflang alternates`).toEqual(want);
}

/** Every JSON-LD block parses and speaks schema.org; returns the parsed items. */
function parseJsonLd(blocks: string[]): Record<string, unknown>[] {
  return blocks.map((text, i) => {
    let item: unknown;
    expect(() => { item = JSON.parse(text); }, `JSON-LD block ${i + 1} is valid JSON:\n${text.slice(0, 300)}`).not.toThrow();
    expect(item, `JSON-LD block ${i + 1} is an object`).toEqual(expect.any(Object));
    const data = item as Record<string, unknown>;
    expect(data['@context'], `JSON-LD block ${i + 1}: @context`).toBe('https://schema.org');
    expect(typeof data['@type'], `JSON-LD block ${i + 1}: @type`).toBe('string');
    return data;
  });
}

/**
 * JSON-LD: the page's own items, in the page language, pointing at the public URLs. One Person for the whole site (the same
 * @id on the home page and as the main entity of the profile pages); the WebSite, which gives Google the site name, only on
 * the home page of the domain root (Google reads it nowhere else).
 */
function expectJsonLd(blocks: string[], locale: Locale, spec: PageSpec) {
  const items = parseJsonLd(blocks);
  const rootHome = locale === DEFAULT_LOCALE && spec.route === '/';
  expect(items.map(item => item['@type']).sort(), 'JSON-LD types').toEqual([...(rootHome ? ['WebSite'] : []), ...Object.keys(spec.ld)].sort());
  const byType = Object.fromEntries(items.map(item => [String(item['@type']), item]));
  // a Person has no language; the pages and the site do
  for (const item of items) if (!['Person', 'WebSite', 'BreadcrumbList'].includes(String(item['@type']))) expect(item.inLanguage, `${item['@type']}: inLanguage`).toBe(locale);

  if (rootHome) {
    expect(norm(String(byType.WebSite.url)), 'WebSite: url').toBe(norm(SITE_URL));
    expect(byType.WebSite.name, 'WebSite: name').toBe(SITE_NAME.uk);
    expect(byType.WebSite.alternateName, 'WebSite: the English name as an alternate').toContain(SITE_NAME.en);
  }
  const personId = `${SITE_URL}/#person`;
  if (byType.Person) expect(byType.Person['@id'], 'Person: the site-wide @id').toBe(personId);
  if (byType.ProfilePage) {
    const main = byType.ProfilePage.mainEntity as Record<string, unknown>;
    expect([main['@type'], main['@id']], "ProfilePage: its main entity is the site's Person").toEqual(['Person', personId]);
  }
  if (byType.CreativeWork) expect((byType.CreativeWork.creator as Record<string, unknown>)['@id'], "CreativeWork: made by the site's Person").toBe(personId);
  if (byType.BreadcrumbList && spec.ld.BreadcrumbList?.trail) {
    const items = byType.BreadcrumbList.itemListElement as { position: number; item: string }[];
    expect(items.map(i => [i.position, norm(i.item)]), 'BreadcrumbList: home → works → the case').toEqual(spec.ld.BreadcrumbList.trail.map((u, i) => [i + 1, norm(u)]));
  }
  for (const [type, want] of Object.entries(spec.ld)) {
    const item = byType[type];
    const named = type === 'ProfilePage' ? item.mainEntity as Record<string, unknown> : item;
    if (want.name !== undefined) expect(named.name, `${type}: name`).toBe(want.name);
    if (want.url !== undefined) expect(norm(String(item.url)), `${type}: url`).toBe(norm(want.url));
    if (want.questions) {
      const questions = (item.mainEntity as { '@type': string; name: string }[]).map(q => `${q['@type']}: ${q.name}`);
      expect(questions, `${type}: questions`).toEqual(want.questions.map(q => `Question: ${q}`));
    }
  }
}

/** <head> of a live page: language, title, description, indexable, canonical, hreflang, Open Graph, JSON-LD. */
function expectHead(head: Head, locale: Locale, spec: PageSpec) {
  const self = absUrl(locale, spec.route);
  expect(head.lang, 'html[lang]').toBe(locale);
  expect(head.title, '<title>').toBe(spec.title);
  expect(head.descriptions, 'meta description (once)').toEqual([spec.description]);
  expect(isNoindex(head), `meta robots must let the page be indexed: ${head.robots.join(' | ')}`).toBe(false);
  expect(head.canonicals.map(norm), 'canonical: the page itself, once').toEqual([self]);
  expectAlternates(head.alternates, spec.route, 'HTML');
  expect(head.og['og:url'] && norm(head.og['og:url']), 'og:url').toBe(self);
  expect(head.og['og:title'], 'og:title').toBe(spec.title);
  expect(head.og['og:locale'], 'og:locale').toMatch(new RegExp(`^${locale}_[A-Z]{2}$`));
  // the link preview: this page's own picture (drawn at build time), its size and a text alternative; X shows it large
  expect(head.og['og:image'] && new URL(head.og['og:image']).pathname, 'og:image: a preview of this very page').toBe(ogImagePath(locale, spec.route));
  expect(head.og['og:image'] && new URL(head.og['og:image']).origin, 'og:image: the public origin').toBe(new URL(SITE_URL).origin);
  expect([head.og['og:image:width'], head.og['og:image:height'], head.og['og:image:type']], 'og:image size and type').toEqual(['1200', '630', 'image/png']);
  expect(head.og['og:image:alt']?.trim(), 'og:image:alt').toBeTruthy();
  expect(head.twitter['twitter:card'], 'twitter:card').toBe('summary_large_image');
  expectJsonLd(head.jsonLd, locale, spec);
}

/**
 * Every <img> has a text alternative. An empty alt marks a decorative picture, which assistive tech skips
 * (alt="" takes an <img> out of the accessibility tree just like aria-hidden does, so aria-hidden is not required
 * on top of it), so it must not be named another way and must never be the only content of a link or button.
 * Then the same from the assistive-tech side: every picture it can still reach has a name.
 */
async function expectImageAlts(page: Page) {
  const images = await page.locator('img').evaluateAll(imgs => imgs.map(img => {
    const control = img.closest('a[href], button, [role="link"], [role="button"]');
    const src = img.getAttribute('src') ?? '';
    return {
      src: (() => { try { return decodeURIComponent(src); } catch { return src; } })().slice(0, 100),
      alt: img.getAttribute('alt'),
      ownName: img.getAttribute('aria-label') ?? img.getAttribute('aria-labelledby') ?? img.getAttribute('title'),
      role: img.getAttribute('role'),
      controlName: control ? (control.getAttribute('aria-label') ?? control.textContent ?? '').trim() : null,
    };
  }));
  const problems = images.flatMap(({ src, alt, ownName, role, controlName }) => {
    if (alt === null) return [`${src}: no alt attribute`];
    if (alt.trim()) return /\.(avif|gif|jpe?g|png|svg|webp)$/i.test(alt.trim()) ? [`${src}: the alt is a file name «${alt}»`] : [];
    if (ownName) return [`${src}: alt="" but named «${ownName}»`];
    if (role && role !== 'presentation' && role !== 'none') return [`${src}: alt="" but role="${role}"`];
    if (controlName === '') return [`${src}: alt="" is the only content of a link or button`];
    return [];
  });
  expect(problems, 'every <img> has a text alternative; an empty one only on a decorative picture').toEqual([]);
  await expect(page.getByRole('img', { name: /^\s*$/ }), 'pictures exposed to assistive tech without a name').toHaveCount(0);
}

/** Every cookie the browser holds now, also written into the report as an annotation («cookies after …»). */
async function siteCookies(context: BrowserContext, moment = 'the visit'): Promise<string[]> {
  const cookies = (await context.cookies()).map(c =>
    `${c.name}=${c.value} (path=${c.path}, ${c.expires < 0 ? 'session' : `expires ${new Date(c.expires * 1000).toISOString()}`}, SameSite=${c.sameSite})`);
  test.info().annotations.push({ type: `cookies after ${moment}`, description: cookies.join('; ') || 'none' });
  return cookies;
}

/**
 * Watches every response the page gets from now on (documents, redirects, prefetches, assets) for Set-Cookie,
 * so a cookie that is set and later dropped or overwritten is caught too. Call the result to read what was seen.
 */
function watchSetCookie(page: Page): () => Promise<string[]> {
  const seen: Promise<string | null>[] = [];
  page.on('response', response => {
    seen.push(response.headerValue('set-cookie').then(value => (value ? `${response.url()}: ${value}` : null), () => null));
  });
  return async () => (await Promise.all(seen)).filter((line): line is string => line !== null);
}

/* ================= live pages ================= */

test.describe('pages in the browser', () => {
  for (const locale of LOCALES) {
    for (const spec of pagesFor(locale)) {
      test(`${path(locale, spec.route)} answers 200 and describes itself`, async ({ page }) => {
        await visit(page, locale, spec.route);
        await expectOneH1(page, spec.h1);
        await waitForIdle(page, IDLE); // hydrated, lazy parts loaded, late console errors caught
        expectHead(await readHead(page), locale, spec);
        await expectImageAlts(page);
      });
    }
  }
});

test.describe('pages without JavaScript (what a crawler gets)', () => {
  test.use({ javaScriptEnabled: false });
  test.skip(({ isMobile }) => isMobile, 'the server HTML does not depend on the viewport: checked once, in the desktop project');

  for (const locale of LOCALES) {
    for (const spec of pagesFor(locale)) {
      test(`${path(locale, spec.route)} is complete in the server HTML`, async ({ page }) => {
        const response = await visit(page, locale, spec.route);
        expect(response.headers()['content-type'], 'content-type').toMatch(/^text\/html/);
        const head = await readHead(page);
        expectHead(head, locale, spec);
        await expectOneH1(page, spec.h1);
        await expectImageAlts(page);

        // the language versions live in the HTML (next-intl's HTTP Link header is off: alternateLinks: false);
        // should a Link header with hreflang come back, it must name the same pages as the HTML
        const fromHeader = linkHeaderAlternates(await response.headerValue('link'));
        if (fromHeader.length) {
          const paths = (list: [string, string][]) => Object.fromEntries(list.map(([lang, url]) => [lang, new URL(url, SITE_URL).pathname]));
          expect(paths(fromHeader), 'hreflang in the HTTP Link header').toEqual(paths(head.alternates));
        }
      });
    }
  }
});

/* ================= unknown paths ================= */

/* A 404 is a whole page of the site, drawn on the server (app/global-not-found.tsx): what a visitor sees after hydration,
   what a crawler reads with JavaScript off, and what the client router gets when a link leads to it. */
test.describe('unknown paths', () => {
  for (const locale of LOCALES) {
    for (const { url, route, kind, want } of notFoundPagesFor(locale)) {
      test(`${url} answers 404 with the ${kind === 'case' ? '«case missing»' : 'site’s 404'} page, title kept once hydrated`, async ({ page }) => {
        const broken = watchRedirectsAndServerErrors(page);
        await visit(page, locale, route, { status: 404 });
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expectOneH1(page, want.h1);
        const main = page.getByRole('main');
        for (const link of want.links) {
          await expect(main.getByRole('link', { name: link.name, exact: true })).toHaveAttribute('href', path(locale, link.route));
        }
        await waitForIdle(page, IDLE); // hydrated, link prefetches done, late console errors caught

        const head = await readHead(page);
        expect(head.lang, 'html[lang] once hydrated').toBe(locale);
        expect(head.title, '<title> once hydrated').toBe(want.title);
        expect(head.descriptions, 'meta description (once)').toEqual([want.description]);
        expect(isNoindex(head), 'a 404 is not indexed').toBe(true);
        expect(head.canonicals, 'a 404 names no canonical page').toEqual([]);
        expect(head.alternates, 'a 404 names no language versions').toEqual([]);
        parseJsonLd(head.jsonLd);
        await expectOneH1(page, want.h1); // the client render keeps the server's page
        await expectImageAlts(page);
        expect(broken, 'redirected or failed requests, link prefetches included').toEqual([]);
      });
    }
  }

  // the УКР link of /works/nope used to be /uk/works/nope, whose prefetch bounced between two 307s for good
  test(`${path('uk', '/works/nope')} does not loop in redirects`, async ({ page }) => {
    const broken = watchRedirectsAndServerErrors(page);
    await visit(page, 'uk', '/works/nope', { status: 404 });
    // a loop starts with a link prefetch after hydration: give it the idle wait plus 10 s before calling the page clean
    await waitForIdle(page, IDLE);
    await page.waitForEvent('response', { predicate: r => r.status() >= 300 && r.status() < 400, timeout: 10_000 }).catch(() => null);
    expect(broken, 'redirected or failed requests').toEqual([]);
  });

  test('a client-side request for a 404 (link prefetch or click) gets the 404, never a redirect or a server error', async ({ request, isMobile }) => {
    test.skip(isMobile, 'server responses do not depend on the viewport: checked once, in the desktop project');
    // file-like addresses are left out: they never reach the proxy, and no link of the site points at one
    const routes = NOT_FOUND_ROUTES.filter(({ route }) => !route.includes('.'));
    for (const locale of LOCALES) {
      for (const { route } of routes) {
        for (const prefetch of [true, false]) {
          const url = path(locale, route), what = `${url} as ${prefetch ? 'a prefetch' : 'a navigation'}`;
          const response = await request.get(url, { headers: { RSC: '1', ...(prefetch ? { 'Next-Router-Prefetch': '1' } : {}) }, maxRedirects: 0 });
          expect.soft(response.status(), `${what}: status`).toBe(404);
          expect.soft(response.headers()['content-type'] ?? '', `${what}: an RSC payload`).toMatch(/^text\/x-component/);
        }
      }
    }
  });

  test('real files still load: robots.txt, sitemap.xml, the favicon, images, Next.js assets', async ({ request, isMobile }) => {
    test.skip(isMobile, 'server responses do not depend on the viewport: checked once, in the desktop project');
    const script = /\/_next\/static\/[^"']+\.js/.exec(await (await request.get('/')).text())?.[0];
    expect(script, 'a Next.js script on the home page').toBeTruthy();
    const files: [url: string, type: RegExp][] = [
      ['/robots.txt', /^text\/plain/], ['/sitemap.xml', /xml/], ['/favicon.ico', /^image\//],
      ['/icon.png', /^image\/png/], ['/apple-icon.png', /^image\/png/], ['/manifest.webmanifest', /json/],
      ['/llms.txt', /^text\/markdown/],
      ['/memes/m44.jpg', /^image\/jpeg/], ['/img/cover-tesma.jpg', /^image\/jpeg/],
      ['/_next/image?url=%2Fmemes%2Fm44.jpg&w=640&q=75', /^image\//], [script!, /javascript/],
    ];
    for (const [url, type] of files) {
      const response = await request.get(url, { maxRedirects: 0 });
      expect.soft(response.status(), `${url}: status`).toBe(200);
      expect.soft(response.headers()['content-type'] ?? '', `${url}: content-type`).toMatch(type);
    }
  });

  test('the site has its own icon, a manifest and an llms.txt with the same facts as the pages', async ({ page, request, isMobile }) => {
    test.skip(isMobile, 'server responses do not depend on the viewport: checked once, in the desktop project');
    await page.goto('/');
    await expect(page.locator('head link[rel="icon"][type="image/png"]'), 'the brand icon').toHaveCount(1);
    await expect(page.locator('head link[rel="apple-touch-icon"]'), 'the home-screen icon').toHaveCount(1);
    await expect(page.locator('head link[rel="manifest"]')).toHaveCount(1);
    // not the framework's default icon (three bitmaps): ours is two small PNGs, 48 and 32 px
    const ico = await (await request.get('/favicon.ico')).body();
    expect(ico.readUInt16LE(4), 'favicon.ico: two sizes').toBe(2);
    expect(ico.subarray(6 + 2 * 16, 6 + 2 * 16 + 4).toString('latin1'), 'favicon.ico: PNG inside').toBe('\x89PNG');
    const manifest = await (await request.get('/manifest.webmanifest')).json();
    expect(manifest.name).toBe(SITE_NAME.uk);
    const llms = await (await request.get('/llms.txt')).text();
    expect(llms.startsWith(`# ${SITE_NAME.en}`), 'llms.txt: the site name as its title').toBe(true);
    for (const p of projectsFor('en')) expect.soft(llms, `llms.txt: the ${p.title} case`).toContain(new URL(path('en', `/works/${p.slug}`), SITE_URL).href);
    expect(llms, 'llms.txt: the prices').toContain(MESSAGES.en.home.t1p);
  });

  test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test.skip(({ isMobile }) => isMobile, 'the server HTML does not depend on the viewport: checked once, in the desktop project');

    for (const locale of LOCALES) {
      for (const { url, route, want } of notFoundPagesFor(locale)) {
        test(`${url} is the whole 404 page in the server HTML: 404, noindex, title, language, h1, links`, async ({ page }) => {
          const response = await visit(page, locale, route, { status: 404 });
          expect(response.headers()['content-type'], 'content-type').toMatch(/^text\/html/);
          const head = await readHead(page);
          expect(head.lang, 'html[lang]').toBe(locale);
          expect(head.title, '<title>').toBe(want.title);
          expect(head.descriptions, 'meta description (once)').toEqual([want.description]);
          expect(isNoindex(head), 'a 404 is not indexed').toBe(true);
          expect(head.canonicals, 'a 404 names no canonical page').toEqual([]);
          expect(head.alternates, 'a 404 names no language versions').toEqual([]);
          expect(linkHeaderAlternates(await response.headerValue('link')), 'nor in an HTTP Link header').toEqual([]);
          await expectOneH1(page, want.h1);
          const main = page.getByRole('main');
          for (const link of want.links) {
            await expect(main.getByRole('link', { name: link.name, exact: true })).toHaveAttribute('href', path(locale, link.route));
          }
          await expectImageAlts(page);
        });
      }
    }

    // more file-like addresses bots try: outside /en they skip the proxy and get the default (Ukrainian) 404
    for (const locale of LOCALES) {
      for (const route of ['/wp-login.php', '/foo.txt']) {
        test(`${path(locale, route)} gets the site’s 404 page in ${locale}`, async ({ page }) => {
          const want = notFoundPage(locale, 'page');
          await visit(page, locale, route, { status: 404 });
          await expect(page.locator('html')).toHaveAttribute('lang', locale);
          await expect(page).toHaveTitle(want.title);
          await expectOneH1(page, want.h1);
        });
      }
    }
  });
});

/* ================= language links ================= */

test.describe('language links', () => {
  test.use({ javaScriptEnabled: false }); // the links are in the server HTML
  test.skip(({ isMobile }) => isMobile, 'the server HTML does not depend on the viewport: checked once, in the desktop project');

  test('УКР / ENG lead straight to this page in each language, no redirect: every page and every 404', async ({ page, request }) => {
    const statusOf = new Map<string, number>();
    for (const locale of LOCALES) {
      const visits = [
        ...pagesFor(locale).map(spec => ({ route: spec.route, status: 200 })),
        ...NOT_FOUND_ROUTES.map(({ route }) => ({ route, status: 404 })),
      ];
      for (const { route, status } of visits) {
        const here = path(locale, route);
        await visit(page, locale, route, { status });
        const links = await sel.langSwitch(page, { includeHidden: true }).getByRole('link', { includeHidden: true }).evaluateAll(as => as.map(a => ({ lang: a.getAttribute('lang') ?? '', href: a.getAttribute('href') ?? '' })));
        expect(links.map(l => l.lang), `${here}: one link per language`).toEqual([...LOCALES]);
        for (const { lang, href } of links) {
          expect.soft(href, `${here}: the ${lang} link`).toBe(path(lang as Locale, route));
          if (!statusOf.has(href)) statusOf.set(href, (await request.get(href, { maxRedirects: 0 })).status());
          expect.soft(statusOf.get(href), `${here}: the ${lang} link ${href} answers without a redirect`).toBe(status);
        }
      }
    }
  });
});

/* ================= language cookie ================= */

/* next-intl sets its NEXT_LOCALE cookie when the page language differs from the browser's Accept-Language and when the
   УКР/ENG switch is used, so each group pins the browser language, and a crawler sends none at all. Besides the cookie
   jar at the end, every response is checked for Set-Cookie. */
test.describe('language cookie (the privacy page promises no cookies)', () => {
  test.describe('Ukrainian-language browser', () => {
    test.use({ locale: 'uk-UA' });

    test('Ukrainian pages set no cookie', async ({ page, context }) => {
      const setCookies = watchSetCookie(page);
      for (const route of ['/', '/works']) {
        await visit(page, 'uk', route);
        await waitForIdle(page, IDLE); // link prefetches included
      }
      expect(await setCookies(), 'Set-Cookie in any response').toEqual([]);
      expect(await siteCookies(context)).toEqual([]);
    });

    test('opening the English version sets no cookie', async ({ page, context }) => {
      const setCookies = watchSetCookie(page);
      await visit(page, 'en');
      await waitForIdle(page, IDLE);
      expect(await setCookies(), 'Set-Cookie in any response').toEqual([]);
      expect(await siteCookies(context)).toEqual([]);
    });

    test('switching the language with УКР / ENG sets no cookie', async ({ page, context }) => {
      const setCookies = watchSetCookie(page);
      await visit(page, 'uk', '/works');
      await waitForIdle(page, IDLE); // hydrated: the click goes through the site's own link handling
      expect(await siteCookies(context, 'the Ukrainian page'), 'no cookie before the switch').toEqual([]);
      await showPrefs(page); // on a phone the switch waits in the menu
      await sel.langSwitch(page).getByRole('link', { name: 'ENG' }).click();
      await expect(page).toHaveURL(path('en', '/works'), { timeout: NAV_TIMEOUT });
      await waitForIdle(page, IDLE);
      expect(await siteCookies(context, 'the switch to ENG'), 'no cookie after ENG').toEqual([]);
      await showPrefs(page);
      await sel.langSwitch(page).getByRole('link', { name: 'УКР' }).click();
      await expect(page).toHaveURL(path('uk', '/works'), { timeout: NAV_TIMEOUT });
      await waitForIdle(page, IDLE);
      expect(await setCookies(), 'Set-Cookie in any response').toEqual([]);
      expect(await siteCookies(context, 'the switch back to УКР'), 'no cookie after УКР').toEqual([]);
    });
  });

  test.describe('English-language browser', () => {
    test.use({ locale: 'en-US' });

    test('the Ukrainian home page sets no cookie', async ({ page, context }) => {
      const setCookies = watchSetCookie(page);
      await visit(page, 'uk'); // no language detection: / stays Ukrainian for everyone
      await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
      await waitForIdle(page, IDLE);
      expect(await setCookies(), 'Set-Cookie in any response').toEqual([]);
      expect(await siteCookies(context)).toEqual([]);
    });
  });

  test('a crawler (no Accept-Language) gets no cookie from any page, redirect or 404', async ({ request, isMobile }) => {
    test.skip(isMobile, 'server responses do not depend on the viewport: checked once, in the desktop project');
    const urls = [
      ...LOCALES.flatMap(locale => [...pagesFor(locale).map(spec => spec.route), ...NOT_FOUND_ROUTES.map(nf => nf.route)].map(route => path(locale, route))),
      '/uk', '/uk/works', '/en/', // redirects to the one address of a page
    ];
    const withCookie: string[] = [];
    for (const url of urls) {
      // the API request context sends no Accept-Language, like a crawler
      const response = await request.get(url, { maxRedirects: 0 });
      const setCookie = response.headersArray().filter(h => h.name.toLowerCase() === 'set-cookie').map(h => h.value);
      if (setCookie.length) withCookie.push(`${url} (${response.status()}): ${setCookie.join(' | ')}`);
    }
    expect(withCookie, 'responses with Set-Cookie').toEqual([]);
  });
});

/* ================= sitemap, robots, duplicate URLs ================= */

test.describe('crawler files', () => {
  test.skip(({ isMobile }) => isMobile, 'server responses do not depend on the viewport: checked once, in the desktop project');

  const allPages = LOCALES.flatMap(locale => pagesFor(locale).map(spec => ({ locale, route: spec.route, url: absUrl(locale, spec.route) })));

  test('every page has its own link preview: a 1200×630 PNG served straight, without a redirect', async ({ request }) => {
    for (const { locale, route } of allPages) {
      const url = ogImagePath(locale, route);
      const response = await request.get(url, { maxRedirects: 0 });
      expect(response.status(), url).toBe(200);
      expect(response.headers()['content-type'], url).toBe('image/png');
      const png = await response.body();
      // PNG signature, then the IHDR chunk: width and height as 32-bit big-endian numbers at bytes 16 and 20
      expect(png.subarray(1, 4).toString('latin1'), `${url}: a PNG`).toBe('PNG');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)], `${url}: size`).toEqual([1200, 630]);
      expect(png.length, `${url}: under the 5 MB the X card allows`).toBeLessThan(5 * 1024 * 1024);
    }
  });

  test('a link preview for a language the site does not have answers 404, never a server error', async ({ request }) => {
    const [someCase] = projectsFor(DEFAULT_LOCALE);
    for (const url of ['/de/opengraph-image/og', '/zz/about/opengraph-image/og', `/zz/works/${someCase.slug}/opengraph-image/og`, '/%3Cscript%3E/opengraph-image/og']) {
      expect((await request.get(url, { maxRedirects: 0 })).status(), url).toBe(404);
    }
  });

  test('sitemap.xml lists every page in both languages with its language versions', async ({ page, request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type'], 'content-type').toMatch(/xml/);

    const sitemap = await page.evaluate(xml => {
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      const SM = 'http://www.sitemaps.org/schemas/sitemap/0.9', XHTML = 'http://www.w3.org/1999/xhtml';
      return {
        error: doc.getElementsByTagName('parsererror')[0]?.textContent ?? null,
        root: `${doc.documentElement.namespaceURI} ${doc.documentElement.localName}`,
        urls: [...doc.getElementsByTagNameNS(SM, 'url')].map(url => ({
          loc: url.getElementsByTagNameNS(SM, 'loc')[0]?.textContent?.trim() ?? '',
          alternates: [...url.getElementsByTagNameNS(XHTML, 'link')]
            .filter(link => link.getAttribute('rel') === 'alternate')
            .map(link => [link.getAttribute('hreflang') ?? '', link.getAttribute('href') ?? ''] as [string, string]),
        })),
      };
    }, await response.text());

    expect(sitemap.error, 'well-formed XML').toBeNull();
    expect(sitemap.root, 'root element').toBe('http://www.sitemaps.org/schemas/sitemap/0.9 urlset');
    const locs = sitemap.urls.map(u => norm(u.loc));
    expect(locs.length, 'each page listed once').toBe(new Set(locs).size);
    expect([...locs].sort(), 'the listed pages').toEqual(allPages.map(p => p.url).sort());
    for (const { loc, alternates } of sitemap.urls) {
      const listed = allPages.find(p => p.url === norm(loc));
      if (listed) expectAlternates(alternates, listed.route, `sitemap ${loc}`);
    }
    // a sitemap lists final addresses: each one is a live page here, not a redirect
    for (const { url } of allPages) {
      const live = await request.get(new URL(url).pathname, { maxRedirects: 0 });
      expect.soft(live.status(), `${url} from the sitemap`).toBe(200);
    }
  });

  test('robots.txt is valid, lets crawlers in and points to the sitemap', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type'], 'content-type').toMatch(/^text\/plain/);

    const lines = (await response.text()).split(/\r?\n/).map(line => line.replace(/#.*$/, '').trim()).filter(Boolean);
    const rules = lines.map(line => /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line));
    expect(lines.filter((_, i) => !rules[i]), 'every line is «Field: value»').toEqual([]);
    const fields = rules.flatMap(r => (r ? [[r[1].toLowerCase(), r[2].trim()] as const] : []));
    const values = (name: string) => fields.filter(([field]) => field === name).map(([, value]) => value);

    const known = ['user-agent', 'allow', 'disallow', 'sitemap', 'crawl-delay', 'host'];
    expect(fields.map(([field]) => field).filter(field => !known.includes(field)), 'only known fields').toEqual([]);
    expect(fields[0]?.[0], 'rules start with a User-Agent line').toBe('user-agent');
    expect(values('user-agent'), 'a group for every crawler').toContain('*');

    // rules of the «*» group (RFC 9309): the longest matching rule wins, Allow wins a tie; * and $ are wildcards
    const groups: { agents: string[]; rules: [kind: string, rule: string][] }[] = [];
    for (const [field, value] of fields) {
      const last = groups.at(-1);
      if (field === 'user-agent') {
        if (last && !last.rules.length) last.agents.push(value); else groups.push({ agents: [value], rules: [] });
      } else if ((field === 'allow' || field === 'disallow') && last && value) last.rules.push([field, value]);
    }
    const forAll = groups.filter(g => g.agents.includes('*')).flatMap(g => g.rules);
    const matches = (rule: string, pathname: string) =>
      new RegExp(`^${rule.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*').replace(/\\\$$/, '$')}`).test(pathname);
    const blocked = allPages.map(p => new URL(p.url).pathname).filter(pathname => {
      const winner = forAll.filter(([, rule]) => matches(rule, pathname))
        .sort((a, b) => b[1].length - a[1].length || (a[0] === 'allow' ? -1 : 1))[0];
      return winner?.[0] === 'disallow';
    });
    expect(blocked, 'pages closed to crawlers').toEqual([]);
    expect(values('sitemap'), 'Sitemap: the absolute public URL').toEqual([new URL('/sitemap.xml', SITE_URL).href]);
  });

  test('every page has one address: /uk/… and trailing slashes redirect to it', async ({ request }) => {
    const slug = projectsFor(DEFAULT_LOCALE)[0].slug;
    const variants: [from: string, to: string][] = [
      ['/uk', path('uk', '/')],
      ['/uk/works', path('uk', '/works')],
      [`/uk/works/${slug}`, path('uk', `/works/${slug}`)],
      ['/uk/cv', path('uk', '/cv')],
      ['/en/', path('en', '/')],
      ['/works/', path('uk', '/works')],
      ['/en/about/', path('en', '/about')],
    ];
    for (const [from, to] of variants) {
      const response = await request.get(from, { maxRedirects: 0 });
      expect.soft([301, 302, 303, 307, 308], `${from} redirects`).toContain(response.status());
      const location = response.headers()['location'];
      expect.soft(location && new URL(location, SITE_URL).pathname, `${from} redirects to`).toBe(to);
    }
  });
});
