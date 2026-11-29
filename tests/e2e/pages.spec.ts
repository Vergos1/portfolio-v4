/* «Про мене», «Резюме», the privacy policy and the 404 page, in both languages, on desktop and on mobile:
   - About: the QA cat meme with cats on; with cats off the typographic card in the same spot and size, nothing jumps;
   - CV: no cats, no rolling balls, no cat shower (they all come back on the next page); the «PDF» button explains
     how to save a PDF instead of printing; the print-out is exactly three A4 pages without the site's header and footer;
   - privacy: every contents entry takes the reader to its section and lights up; the text says there are no cookies;
   - 404: the cat meme with its caption; with cats off the big cut-out «404» takes its place, nothing jumps.
   Expected values come from messages/*.json, src/constants and design/prototype (SPEC.md «Меми», cv.html, 404.html).
   Every test also passes the console guard of the `page` fixture. */
import type { Page } from '@playwright/test';
import { CONTACT_EMAIL } from '@/config';
import { KONAMI, MEME } from '@/constants';
import {
  test, expect as baseExpect, LOCALES, MESSAGES, layoutBox, path, sel, setCats, visit, waitForIdle, type Box, type Locale,
} from './support/fixtures';
import {
  A4, drawnText, isUncovered, litEntries, memePictures, pdfPages, pictureOf, settledTop, topOf, watchPrinting,
} from './support/pages.helpers';

/* These pages animate in (GSAP), scroll smoothly (Lenis) and run physics; the mobile emulation renders at DPR 3.
   On a loaded machine (parallel workers, other suites) that takes far longer than on a quiet one, so the waits
   are generous. Passing assertions return as soon as they hold; only a real failure waits the full time. */
test.describe.configure({ timeout: 120_000 });
const expect = baseExpect.configure({ timeout: 15_000 });
const idle = (page: Page) => waitForIdle(page, { timeout: 45_000 });

/* ---------- approved copy ---------- */

/** Caption of the 404 cat (design/prototype/404.html). */
const CAPTION_404: Record<Locale, string> = { uk: 'Але ж на моєму ноуті все працювало.', en: 'But it worked on my machine.' };

/** The privacy policy's own words that there are no cookies (section «Cookies і що зберігає браузер» / «Cookies and what your browser stores»). */
const NO_COOKIES: Record<Locale, RegExp> = {
  uk: /Cookies теж немає, тому немає й банера про них\./,
  en: /There are no cookies either, so there’s no cookie banner\./,
};
/**
 * The same section matches the code (docs/audit/security.md S4): no analytics is promised, the browser keeps the theme,
 * the cats choice and the press marks (src/constants/storage.ts), and the language is not stored (localeCookie: false).
 */
const STORAGE_TRUTH: Record<Locale, RegExp[]> = {
  uk: [/Аналітики на сайті немає/, /тема \(день чи ніч\) і чи показувати котиків/, /заставки/, /Мова сайту не зберігається/],
  en: [/There are no analytics on the site/, /the theme \(day or night\) and whether to show the cats/, /intro/, /The language isn’t stored/],
};

/* ================= «Про мене» ================= */

test.describe('about page', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale].about;
    const cardLines = [t.phTop, t.phBig, t.phBot];

    test(`with cats on the QA cat meme shows; with cats off the placeholder card takes its spot at its size (${locale})`, async ({ page }) => {
      await visit(page, locale, '/about');
      const meme = page.getByRole('figure', { name: t.memeCap, exact: true });
      const photo = page.getByAltText(t.memeAlt, { exact: true });
      const caption = page.getByText(t.memeCap, { exact: true });

      // cats on (the default): the QA cat with its caption, no placeholder card
      await expect(meme).toBeVisible();
      await expect(meme.getByRole('img', { name: t.memeAlt, exact: true })).toBeVisible();
      await expect.poll(() => pictureOf(photo), { message: 'the QA cat picture has loaded' }).toEqual({ meme: MEME.aboutQa, loaded: true });
      await expect(caption).toBeVisible();
      for (const line of cardLines) {
        await expect(page.getByText(line, { exact: true })).toBeAttached(); // the card is on the page, only hidden
        await expect(page.getByText(line, { exact: true })).toBeHidden();
      }
      await idle(page); // fonts in: the caption has its final height
      const memeBox = await layoutBox(meme);

      // cats off with the footer switch: the card stands where the meme was
      await setCats(page, 'off');
      await expect(photo).toBeAttached();
      await expect(photo).toBeHidden();
      await expect(caption).toBeHidden();
      for (const line of cardLines) await expect(page.getByText(line, { exact: true })).toBeVisible();
      const card = sel.aboutPlaceholder(page, cardLines);
      await expect(card).toBeVisible();
      const cardBox = await layoutBox(card);

      // one shared box: the card has exactly the meme's place and size, however long the caption is
      const edges = [['left edge', cardBox.x, memeBox.x], ['top edge', cardBox.y, memeBox.y],
        ['width', cardBox.width, memeBox.width], ['height', cardBox.height, memeBox.height]] as const;
      for (const [edge, card, was] of edges) expect(Math.abs(card - was), `${edge}: card vs meme, px`).toBeLessThanOrEqual(1);
    });

    test(`switching cats off does not move the text next to and under the picture (${locale})`, async ({ page }) => {
      await visit(page, locale, '/about');
      await idle(page); // fonts in: the layout is final
      const text = [
        page.getByText(t.essayBig, { exact: true }), // the essay beside the picture (under it on a phone)
        page.getByText(t.tlLead, { exact: true }), // the next section
      ];
      const before = await Promise.all(text.map(layoutBox));

      await setCats(page, 'off');
      await expect(page.getByText(t.phBig, { exact: true })).toBeVisible();
      const after = await Promise.all(text.map(layoutBox));
      after.forEach((box, i) => {
        expect(Math.abs(box.y - before[i].y), `«${[t.essayBig, t.tlLead][i].slice(0, 40)}…» moved by, px`).toBeLessThanOrEqual(1);
        expect(Math.abs(box.x - before[i].x), `«${[t.essayBig, t.tlLead][i].slice(0, 40)}…» moved sideways by, px`).toBeLessThanOrEqual(1);
      });
    });
  }
});

/* ================= «Резюме» ================= */

test.describe('CV page', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale];

    test(`stays serious: no cats, no rolling balls, no cat shower — all of them are back on the next page (${locale})`, async ({ page, isMobile }) => {
      await visit(page, locale, '/cv');
      await idle(page); // hydrated: the keys below reach the site's listeners
      await expect(sel.memes(page)).toHaveCount(0);
      expect(await memePictures(page), 'cat pictures on the CV').toEqual([]);
      await expect(sel.rollingBalls(page).filter({ visible: true })).toHaveCount(0);

      // the easter-egg keys do nothing here (with the cats switched on, the default)
      await page.keyboard.type('cat');
      for (const key of KONAMI) await page.keyboard.press(key);
      await idle(page); // anything they started would be on screen by now
      await expect(sel.catRain(page)).toHaveCount(0);
      await expect(page.getByText(t.common.eggToast, { exact: true })).toHaveCount(0);
      expect(await memePictures(page), 'cat pictures on the CV after the easter-egg keys').toEqual([]);
      await expect(sel.rollingBalls(page).filter({ visible: true })).toHaveCount(0);

      // the same site one click away: the balls roll again and the same word starts the shower
      await page.getByRole('link', { name: t.cv.allWorksCv, exact: true }).click();
      await expect(page).toHaveURL(path(locale, '/works'));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await idle(page);
      // the balls roll on wide screens only (none at 900 px and below, where they would sit on the text)
      if (!isMobile) await expect(sel.rollingBalls(page).filter({ visible: true })).not.toHaveCount(0);
      await page.keyboard.type('cat');
      await expect(sel.catRain(page)).not.toHaveCount(0);
      await page.keyboard.press('Escape'); // tidy up the shower
    });

    test(`the PDF button explains how to save a PDF and never opens the print dialog (${locale})`, async ({ page }) => {
      const prints = await watchPrinting(page);
      await visit(page, locale, '/cv');
      await idle(page); // hydrated: the button has its handler
      const button = page.getByRole('button', { name: t.cv.pdf, exact: true });
      const hint = page.getByText(t.cv.pdfNote, { exact: true });
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await expect(hint).toBeHidden();

      await button.click();
      await expect(hint).toBeVisible();
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(button).toHaveAttribute('aria-controls', (await hint.getAttribute('id')) ?? '(the hint has no id)');

      // a second press folds the hint away
      await button.click();
      await expect(hint).toBeHidden();
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(await prints(), 'window.print() calls and print dialogs').toBe(0);
    });

    test(`prints on exactly three A4 pages, without the site's header, footer and buttons (${locale})`, async ({ page }) => {
      await visit(page, locale, '/cv');
      await idle(page); // fonts in: they decide where the pages break
      const chrome = [
        page.getByRole('banner'),
        page.getByRole('contentinfo'),
        page.getByRole('button', { name: t.cv.pdf, exact: true }),
        page.getByRole('link', { name: t.cv.endBtn, exact: true }),
      ];
      for (const part of chrome) await expect(part).toBeVisible(); // on screen…

      await page.emulateMedia({ media: 'print' });
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (const part of chrome) await expect(part).toBeHidden(); // …and gone from the print-out

      const pages = pdfPages(await page.pdf({ preferCSSPageSize: true })); // the page's own @page size, like Ctrl+P
      // three since the real work history (2026-11-23): five jobs plus the selected projects; two again once the made-up
      // projects leave the CV (the owner's call)
      expect(pages, 'pages in the printed CV').toHaveLength(3);
      for (const [i, size] of pages.entries()) {
        expect(Math.abs(size.width - A4.width), `page ${i + 1} width ${size.width}pt vs A4 ${A4.width.toFixed(2)}pt`).toBeLessThan(2);
        expect(Math.abs(size.height - A4.height), `page ${i + 1} height ${size.height}pt vs A4 ${A4.height.toFixed(2)}pt`).toBeLessThan(2);
      }
    });
  }
});

/* ================= privacy policy ================= */

test.describe('privacy page', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale].privacy;

    test(`every contents entry takes the reader to its section and lights up (${locale})`, async ({ page, isMobile }) => {
      test.setTimeout(300_000); // on a phone every entry gets a freshly opened page
      const entries = page.getByRole('navigation', { name: t.tocL, exact: true }).getByRole('link');

      for (const [i, [title]] of t.sections.entries()) {
        await test.step(`${i + 1}. ${title}`, async () => {
          // On a desktop the contents stay pinned beside the text: the entries are clicked one after another.
          // On a phone they scroll away with the text: each entry is tapped on a freshly opened page,
          // the way a visitor arrives at the policy and picks a section.
          if (i === 0 || isMobile) {
            await visit(page, locale, '/privacy');
            await idle(page); // hydrated: the entries jump smoothly and the highlight follows the scroll
          }
          await expect(entries).toHaveCount(t.sections.length);
          const entry = entries.nth(i);
          await expect(entry).toContainText(title);
          const target = await entry.getAttribute('href');
          expect(target, `href of the entry «${title}»`).toMatch(/^#./);
          const section = page.locator(target!);
          const heading = section.getByRole('heading', { level: 2 });
          await expect(heading).toContainText(title);

          if (isMobile) await entry.tap(); else await entry.click();
          await page.mouse.move(0, 0); // no hover: what lights up is the page's own highlight

          // the section starts in the top third of the window, its heading in full view and not under the header
          const third = page.viewportSize()!.height / 3;
          await expect.poll(() => topOf(section), { message: `«${title}» scrolled up to the top third`, timeout: 20_000 }).toBeLessThanOrEqual(third);
          const top = await settledTop(section);
          expect(top, `«${title}»: top of the section once the scrolling stopped, px`).toBeGreaterThanOrEqual(0);
          expect(top, `«${title}»: top of the section once the scrolling stopped, px`).toBeLessThanOrEqual(third);
          await expect(heading).toBeInViewport({ ratio: 1 });
          expect(await isUncovered(heading), `«${title}»: the heading is not covered`).toBe(true);

          // exactly this entry is lit up in the contents
          await expect.poll(() => litEntries(entries), { message: `only «${title}» is lit up in the contents` }).toEqual([i]);
        });
      }
    });

    test.describe(`read in a browser set to the page language (${locale})`, () => {
      // a reader whose browser speaks the page language; other browser languages and crawlers: routes-seo.spec.ts
      test.use({ locale: MESSAGES[locale].common.locale });

      test(`says the site uses no cookies, and keeps that promise for this reader (${locale})`, async ({ page, context }) => {
        await visit(page, locale, '/privacy');
        const summaryLine = t.tldr.find(line => /cookie/i.test(line));
        expect(summaryLine, 'a line about cookies in the summary').toBeDefined();
        await expect(page.getByText(summaryLine!, { exact: true })).toBeVisible();

        const cookiesSection = t.sections.find(([title]) => /cookie/i.test(title));
        expect(cookiesSection, 'a section about cookies').toBeDefined();
        const [title] = cookiesSection!;
        const entry = page.getByRole('navigation', { name: t.tocL, exact: true }).getByRole('link', { name: title });
        const section = page.locator((await entry.getAttribute('href'))!);
        await expect(section.getByRole('heading', { level: 2 })).toContainText(title);
        await expect(section).toContainText(NO_COOKIES[locale]);
        await expect(section.getByText(NO_COOKIES[locale])).toBeVisible();
        for (const truth of STORAGE_TRUTH[locale]) await expect(section, `the section says ${truth}`).toContainText(truth);
        await expect(page.getByRole('main'), 'no visit counting is promised anywhere').not.toContainText(locale === 'en' ? /counts visits/ : /рахує відвідування знеособлено/);

        await idle(page);
        expect((await context.cookies()).map(c => c.name), 'cookies the site stored').toEqual([]);
      });
    });
  }
});

/* ================= 404 ================= */

test.describe('404 page', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale].notFound;

    test(`shows the cat meme with its caption; with cats off the big cut-out «404» takes its place (${locale})`, async ({ page }) => {
      await visit(page, locale, '/oops', { status: 404 }); // allows only Chrome's 404 log for this document
      const meme = page.getByRole('figure', { name: CAPTION_404[locale], exact: true });
      const photo = page.getByAltText(t.memeAlt, { exact: true });
      const caption = page.getByText(CAPTION_404[locale], { exact: true });
      const cutout = sel.cutout404(page);

      // cats on (the default): the confused cat and the caption, no cut-out; no rolling balls on this page either
      await expect(meme).toBeVisible();
      await expect(meme.getByRole('img', { name: t.memeAlt, exact: true })).toBeVisible();
      await expect.poll(() => pictureOf(photo), { message: 'the 404 cat picture has loaded' }).toEqual({ meme: MEME.notFound, loaded: true });
      await expect(caption).toBeVisible();
      await expect(cutout).toBeHidden();
      await expect(sel.rollingBalls(page).filter({ visible: true })).toHaveCount(0);
      const memeBox = await layoutBox(meme);

      // cats off with the footer switch: the cut-out letters «404» stand in the meme's place
      await setCats(page, 'off');
      await expect(photo).toBeAttached();
      await expect(photo).toBeHidden();
      await expect(caption).toBeHidden();
      await expect(cutout).toBeVisible();
      expect(await drawnText(cutout), 'letters drawn by the cut-out').toBe('404');
      const cutBox = await layoutBox(cutout);
      const overlap = (a: Box, b: Box) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
      expect(overlap(cutBox, memeBox), `the cut-out (${JSON.stringify(cutBox)}) stands where the meme was (${JSON.stringify(memeBox)})`).toBe(true);
    });

    test(`switching cats off does not move the message next to and under the picture (${locale})`, async ({ page }) => {
      await visit(page, locale, '/oops', { status: 404 });
      await idle(page); // fonts in: the layout is final
      const text = [
        page.getByRole('heading', { level: 1 }), // beside the picture (under it on a phone)
        page.getByText(t.lead, { exact: true }),
        page.getByText(t.hint.replace('{email}', CONTACT_EMAIL), { exact: true }),
      ];
      const before = await Promise.all(text.map(layoutBox));

      await setCats(page, 'off');
      await expect(sel.cutout404(page)).toBeVisible();
      const after = await Promise.all(text.map(layoutBox));
      after.forEach((box, i) => {
        expect(Math.abs(box.y - before[i].y), `text ${i + 1} of the message moved by, px`).toBeLessThanOrEqual(1);
        expect(Math.abs(box.x - before[i].x), `text ${i + 1} of the message moved sideways by, px`).toBeLessThanOrEqual(1);
      });
    });
  }
});
