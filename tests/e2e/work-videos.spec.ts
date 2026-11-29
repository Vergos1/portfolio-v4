/* Work videos (src/lib/video.ts, prototype assets/video.js): the preview loop over a project's cover and the case film.
   - lazy: no video is fetched before it plays (not even with its card on screen), nor for a card far below;
   - mouse: hover or keyboard focus plays the preview, leaving pauses and rewinds it; touch: it plays once while in view
     (no endless loop), again only after it has left the screen;
   - the card keeps its size while the video plays (no layout shift), the video shows only once it has a frame;
   - reduced motion: no preview is ever fetched, the cover stays;
   - the case film is a poster print: nothing is fetched until it is opened in the viewer, where it plays the cut for
     the screen width (720p on a phone), falls back to the mp4, and stops when the viewer closes;
   - «next project» carries the preview of the next case.
   The project with videos is read from the data, not guessed. Every test also fails on console errors (the `page` fixture). */
import type { Locator, Page } from '@playwright/test';
import { PROJECTS } from '@/content/projects';
import { test, expect as baseExpect, MESSAGES, visit, waitForIdle } from './support/fixtures';
import { videoSel } from './support/work-videos.selectors';

// a preview waits for the page to load and go idle before anything starts; on a loaded machine that takes a while
test.describe.configure({ timeout: 90_000 });
const expect = baseExpect.configure({ timeout: 15_000 });

const WITH_VIDEO = PROJECTS.find(p => p.video)!;
const WITH_FILM = PROJECTS.find(p => p.film)!;
const BEFORE_VIDEO = PROJECTS[(PROJECTS.indexOf(WITH_VIDEO) - 1 + PROJECTS.length) % PROJECTS.length];
const T = MESSAGES.uk.case;

/** Every request for a video file made by the page from now on. */
function videoRequests(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', r => { if (/\/video\/[^/]+\.(webm|mp4)(\?|$)/.test(r.url())) seen.push(r.url()); });
  return seen;
}

const playing = (v: Locator) => v.evaluate((el: HTMLVideoElement) => !el.paused && el.currentTime > 0);
const sources = (v: Locator) => v.locator('source').count();
/** Scrolls the element to the middle of the screen (not under the sticky header, as scrollIntoViewIfNeeded may leave it). */
const centre = async (target: Locator) => {
  await target.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  // smooth scrolling may still carry the page on: wait until it stands still, so the film stays in view for the clicks
  const page = target.page();
  let last = -1;
  await expect.poll(async () => { const y = await page.evaluate(() => scrollY); const still = y === last; last = y; return still; }, { intervals: [300] }).toBe(true);
};

async function expectPlaying(v: Locator) {
  await expect(v).toHaveClass(/\bon\b/);
  await expect.poll(() => playing(v)).toBe(true);
}
/** The film in the viewer: a plain video in the site's own player (no fade-in class as the previews have). */
const expectFilmPlaying = (v: Locator) => expect.poll(() => playing(v)).toBe(true);
async function expectStopped(v: Locator) {
  await expect(v).not.toHaveClass(/\bon\b/);
  await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
}

test.beforeAll(() => {
  expect(WITH_VIDEO, 'a project with a preview video').toBeTruthy();
  expect(WITH_FILM, 'a project with a film').toBeTruthy();
});

test.describe('preview loop: mouse', () => {
  test.skip(({ isMobile }) => isMobile, 'hover belongs to a mouse');

  test('home: nothing is fetched before the book comes near, hover plays, leaving pauses', async ({ page }) => {
    const requests = videoRequests(page);
    await visit(page, 'uk', '/');
    await waitForIdle(page);
    const pg = videoSel.bookPage(page), v = pg.locator('video.pv');
    // the page has loaded and gone idle, the book is screens away: no sources yet and nothing fetched
    await page.waitForTimeout(2000);
    expect(await sources(v), 'sources of a preview far below the screen').toBe(0);
    expect(requests, 'video requests before the book is near').toEqual([]);

    await pg.scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    expect(requests, 'video requests with the book on screen but nothing hovered').toEqual([]);
    await pg.hover();
    await expectPlaying(v);
    expect(requests.length, 'the preview is fetched once it plays').toBeGreaterThan(0);

    await page.mouse.move(2, 2);
    await expectStopped(v);
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.currentTime), 'rewound after the fade').toBe(0);
  });

  test('/works: hover and keyboard focus play the preview, the card keeps its size', async ({ page }) => {
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    const card = videoSel.wallCard(page, WITH_VIDEO.slug), cv = card.locator('.cv'), v = card.locator('video.pv');
    const box = () => cv.evaluate(el => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);
    const before = await box();
    const cardBefore = await card.evaluate(el => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);

    await card.hover();
    await expectPlaying(v);
    expect(await box(), 'the cover box while the video plays').toEqual(before);
    expect(await card.evaluate(el => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]), 'the card while the video plays').toEqual(cardBefore);
    // the video covers the cover exactly
    // (polled: on a busy machine the card may still be finishing its entrance, which scales the cover and the video)
    await expect.poll(async () => {
      const [vb, cb] = await Promise.all([v.boundingBox(), cv.boundingBox()]);
      return Math.abs(vb!.width - cb!.width) < 3 && Math.abs(vb!.height - cb!.height) < 3;
    }, { message: 'the video fills the cover box' }).toBe(true);

    await page.mouse.move(2, 2);
    await expectStopped(v);

    // keyboard: Tab from the last filter lands on the first card
    const first = page.locator('.wall .wcard').first();
    test.skip(await first.getAttribute('data-slug') !== WITH_VIDEO.slug, 'the project with a video is not the first card');
    await page.locator('.filters button').last().focus();
    await page.keyboard.press('Tab');
    await expect(card).toBeFocused();
    await expectPlaying(v);
    await page.keyboard.press('Tab');
    await expectStopped(v);
  });

  test('«next project» carries the preview of the next case and plays it on hover', async ({ page }) => {
    await visit(page, 'uk', `/works/${BEFORE_VIDEO.slug}`);
    await waitForIdle(page);
    const next = videoSel.nextCase(page), v = next.locator('video.pv');
    await expect(v).toHaveAttribute('data-webm', WITH_VIDEO.video!.webm);
    await next.scrollIntoViewIfNeeded();
    await next.hover();
    await expectPlaying(v);
  });
});

test.describe('preview loop: touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'in-view playback belongs to a touch screen');

  test('/works: plays once while the card is on screen (no endless loop, WCAG 2.2.2), pauses when it scrolls away, plays again on the way back', async ({ page }) => {
    const requests = videoRequests(page);
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    const card = videoSel.wallCard(page, WITH_VIDEO.slug), v = card.locator('video.pv');
    // a page that was only loaded fetches no video, even with the card on screen
    await page.waitForTimeout(2000);
    expect(requests, 'video requests before the visitor touches the page').toEqual([]);
    // the visitor touches the page (a swipe starts the same way): a tap on the counter, which is not a link
    await page.locator('.wbar .cnt').tap();
    await card.scrollIntoViewIfNeeded();
    await expectPlaying(v);
    expect(await v.evaluate((el: HTMLVideoElement) => el.loop), 'on a touch screen the preview does not loop').toBe(false);
    // one run (a few seconds), then the cover comes back while the card is still on screen, and it stays
    await expectStopped(v);
    expect(await v.evaluate((el: HTMLVideoElement) => el.ended || el.currentTime === 0), 'it ran to its end').toBe(true);
    await page.waitForTimeout(1_500);
    await expect(v, 'it does not start again on its own').not.toHaveClass(/on/);
    // away and back: one more run
    await page.locator('.wall .wcard').last().scrollIntoViewIfNeeded();
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
    await centre(card);
    await expectPlaying(v);
    await page.locator('.wall .wcard').last().scrollIntoViewIfNeeded();
    await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.paused), { message: 'it pauses when it scrolls away' }).toBe(true);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('/works: no video is ever fetched, the cover stays', async ({ page, isMobile }) => {
    const requests = videoRequests(page);
    await visit(page, 'uk', '/works');
    await waitForIdle(page);
    const card = videoSel.wallCard(page, WITH_VIDEO.slug), v = card.locator('video.pv');
    if (!isMobile) await card.hover();
    await page.waitForTimeout(2500);
    expect(requests, 'video requests with reduced motion').toEqual([]);
    expect(await sources(v)).toBe(0);
    await expect(v).not.toHaveClass(/\bon\b/);
    await expect(card.locator('.cv img')).toBeVisible();
  });

  test('case film: nothing is fetched until its print is pressed, then it plays in the viewer', async ({ page }) => {
    const requests = videoRequests(page);
    await visit(page, 'uk', `/works/${WITH_FILM.slug}`);
    await waitForIdle(page);
    const film = videoSel.film(page);
    await centre(film);
    await page.waitForTimeout(2500);
    expect(requests, 'the film does not start by itself').toEqual([]);
    await film.getByRole('button', { name: T.openFilm, exact: true }).click();
    await expectFilmPlaying(videoSel.viewerFilm(page));
  });
});

/** Opens the film's print in the viewer; returns the playing video. */
async function openFilm(page: Page) {
  const film = videoSel.film(page);
  await centre(film);
  await film.getByRole('button', { name: T.openFilm, exact: true }).click();
  const v = videoSel.viewerFilm(page);
  await expect(v).toBeVisible();
  return v;
}

test('case film: a poster print until opened; the viewer plays the cut for the screen, 16:9, and closing stops it', async ({ page }) => {
  const requests = videoRequests(page);
  await visit(page, 'uk', `/works/${WITH_FILM.slug}`);
  await waitForIdle(page);
  const cv = videoSel.film(page).locator('.cv');
  await centre(videoSel.film(page));
  const [w, h] = await cv.evaluate(el => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);
  expect(Math.abs(w / h - 16 / 9), 'the film print is 16:9').toBeLessThan(0.03);
  await page.waitForTimeout(1500);
  expect(requests, 'nothing fetched for the film on the page').toEqual([]);

  const v = await openFilm(page);
  await expectFilmPlaying(v);
  await expect(v, 'no browser controls: the site\'s own player').toHaveJSProperty('controls', false);
  // a phone gets the 720p cut, a wide screen the full 1080p one
  const narrow = await page.evaluate(q => matchMedia(q).matches, '(max-width: 900px)');
  const src = await v.evaluate((el: HTMLVideoElement) => new URL(el.currentSrc).pathname);
  expect(src, 'the cut that plays').toMatch(narrow ? /-720\.(webm|mp4)$/ : /ionov-film\.(webm|mp4)$/);
  const [bw, bh] = await page.locator('dialog.viewer .vw-media').evaluate(el => [(el as HTMLElement).offsetWidth, (el as HTMLElement).offsetHeight]);
  expect(Math.abs(bw / bh - 16 / 9), 'the film box in the viewer is 16:9').toBeLessThan(0.03);

  // closing the viewer stops the film and takes it off the page
  const playingEl = await v.elementHandle();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog.viewer[open]')).toHaveCount(0);
  expect(await playingEl!.evaluate((el: HTMLVideoElement) => el.paused || !el.isConnected), 'the film after the viewer closed').toBe(true);
  await expect(page.locator('dialog.viewer video')).toHaveCount(0);
});

/* A webm the browser cannot decode (a GPU decoder giving up on VP9, as seen on loaded machines) falls back to the mp4,
   and the film plays on. The webm is held back so the start is still waiting when the decode error is raised. */
test('a webm that fails to decode falls back to the mp4; the film plays on, and stops when the viewer closes', async ({ page }) => {
  await page.route('**/video/*.webm', async route => { await new Promise(r => setTimeout(r, 3000)); await route.continue().catch(() => {}); });
  await visit(page, 'uk', `/works/${WITH_FILM.slug}`);
  await waitForIdle(page);
  const v = await openFilm(page);
  // the film has asked to play and waits for its webm
  await expect.poll(() => v.evaluate((el: HTMLVideoElement) => !!el.dataset.loaded && !el.paused)).toBe(true);
  await v.evaluate((el: HTMLVideoElement) => el.dispatchEvent(new Event('error')));
  await expect.poll(() => v.evaluate((el: HTMLVideoElement) => el.currentSrc), { timeout: 30_000 }).toMatch(/\.mp4$/);
  await expectFilmPlaying(v);
  const el = await v.elementHandle();
  await page.getByRole('button', { name: T.vClose, exact: true }).click();
  await expect(page.locator('dialog.viewer[open]')).toHaveCount(0); // the viewer closes with a short animation
  expect(await el!.evaluate((x: HTMLVideoElement) => x.paused || !x.isConnected)).toBe(true);
});
