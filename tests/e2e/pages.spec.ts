import type { Page } from '@playwright/test';
import { CONTACT_EMAIL } from '@/config';
import { KONAMI, MEME } from '@/constants';
import {
  test, expect as baseExpect, LOCALES, MESSAGES, layoutBox, path, sel, setCats, visit, waitForIdle, type Box, type Locale,
} from './support/fixtures';
import {
  A4, drawnText, isUncovered, litEntries, memePictures, pdfPages, pictureOf, settledTop, topOf, watchPrinting,
} from './support/pages.helpers';

test.describe.configure({ timeout: 120_000 });
const expect = baseExpect.configure({ timeout: 15_000 });
const idle = (page: Page) => waitForIdle(page, { timeout: 45_000 });

const CAPTION_404: Record<Locale, string> = { uk: 'Але ж на моєму ноуті все працювало.', en: 'But it worked on my machine.' };

const NO_COOKIES: Record<Locale, RegExp> = {
  uk: /Cookies теж немає, тому немає й банера про них\./,
  en: /There are no cookies either, so there’s no cookie banner\./,
};
const STORAGE_TRUTH: Record<Locale, RegExp[]> = {
  uk: [/Vercel Web Analytics/, /хеш, обчислений із самого запиту; він живе не довше доби/, /тема \(день чи ніч\) і чи показувати котиків/, /заставки/, /Мова сайту не зберігається/],
  en: [/Vercel Web Analytics/, /a hash made from the request itself tells visitors apart; it lasts no longer than a day/, /the theme \(day or night\) and whether to show the cats/, /intro/, /The language isn’t stored/],
};

test.describe('about page', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale].about;
    const cardLines = [t.phTop, t.phBig, t.phBot];

    test(`with cats on the QA cat meme shows; with cats off the placeholder card takes its spot at its size (${locale})`, async ({ page }) => {
      await visit(page, locale, '/about');
      const meme = page.getByRole('figure', { name: t.memeCap, exact: true });
      const photo = page.getByAltText(t.memeAlt, { exact: true });
      const caption = page.getByText(t.memeCap, { exact: true });

      await expect(meme).toBeVisible();
      await expect(meme.getByRole('img', { name: t.memeAlt, exact: true })).toBeVisible();
      await expect.poll(() => pictureOf(photo), { message: 'the QA cat picture has loaded' }).toEqual({ meme: MEME.aboutQa, loaded: true });
      await expect(caption).toBeVisible();
      for (const line of cardLines) {
        await expect(page.getByText(line, { exact: true })).toBeAttached();
        await expect(page.getByText(line, { exact: true })).toBeHidden();
      }
      await idle(page);
      const memeBox = await layoutBox(meme);

      await setCats(page, 'off');
      await expect(photo).toBeAttached();
      await expect(photo).toBeHidden();
      await expect(caption).toBeHidden();
      for (const line of cardLines) await expect(page.getByText(line, { exact: true })).toBeVisible();
      const card = sel.aboutPlaceholder(page, cardLines);
      await expect(card).toBeVisible();
      const cardBox = await layoutBox(card);

      const edges = [['left edge', cardBox.x, memeBox.x], ['top edge', cardBox.y, memeBox.y],
        ['width', cardBox.width, memeBox.width], ['height', cardBox.height, memeBox.height]] as const;
      for (const [edge, card, was] of edges) expect(Math.abs(card - was), `${edge}: card vs meme, px`).toBeLessThanOrEqual(1);
    });

    test(`switching cats off does not move the text next to and under the picture (${locale})`, async ({ page }) => {
      await visit(page, locale, '/about');
      await idle(page);
      const text = [
        page.getByText(t.essayBig, { exact: true }),
        page.getByText(t.tlLead, { exact: true }),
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

test.describe('CV page', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale];

    test(`stays serious: no cats, no rolling balls, no cat shower — all of them are back on the next page (${locale})`, async ({ page, isMobile }) => {
      await visit(page, locale, '/cv');
      await idle(page);
      await expect(sel.memes(page)).toHaveCount(0);
      expect(await memePictures(page), 'cat pictures on the CV').toEqual([]);
      await expect(sel.rollingBalls(page).filter({ visible: true })).toHaveCount(0);

      await page.keyboard.type('cat');
      for (const key of KONAMI) await page.keyboard.press(key);
      await idle(page);
      await expect(sel.catRain(page)).toHaveCount(0);
      await expect(page.getByText(t.common.eggToast, { exact: true })).toHaveCount(0);
      expect(await memePictures(page), 'cat pictures on the CV after the easter-egg keys').toEqual([]);
      await expect(sel.rollingBalls(page).filter({ visible: true })).toHaveCount(0);

      await page.getByRole('link', { name: t.cv.allWorksCv, exact: true }).click();
      await expect(page).toHaveURL(path(locale, '/works'));
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await idle(page);
      if (!isMobile) await expect(sel.rollingBalls(page).filter({ visible: true })).not.toHaveCount(0);
      await page.keyboard.type('cat');
      await expect(sel.catRain(page)).not.toHaveCount(0);
      await page.keyboard.press('Escape');
    });

    test(`the PDF button explains how to save a PDF and never opens the print dialog (${locale})`, async ({ page }) => {
      const prints = await watchPrinting(page);
      await visit(page, locale, '/cv');
      await idle(page);
      const button = page.getByRole('button', { name: t.cv.pdf, exact: true });
      const hint = page.getByText(t.cv.pdfNote, { exact: true });
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await expect(hint).toBeHidden();

      await button.click();
      await expect(hint).toBeVisible();
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(button).toHaveAttribute('aria-controls', (await hint.getAttribute('id')) ?? '(the hint has no id)');

      await button.click();
      await expect(hint).toBeHidden();
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(await prints(), 'window.print() calls and print dialogs').toBe(0);
    });

    test(`prints on exactly three A4 pages, without the site's header, footer and buttons (${locale})`, async ({ page }) => {
      await visit(page, locale, '/cv');
      await idle(page);
      const chrome = [
        page.getByRole('banner'),
        page.getByRole('contentinfo'),
        page.getByRole('button', { name: t.cv.pdf, exact: true }),
        page.getByRole('link', { name: t.cv.endBtn, exact: true }),
      ];
      for (const part of chrome) await expect(part).toBeVisible();

      await page.emulateMedia({ media: 'print' });
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      for (const part of chrome) await expect(part).toBeHidden();

      const pages = pdfPages(await page.pdf({ preferCSSPageSize: true }));
      // three since the real work history (2026-11-23): five jobs plus the selected projects; two again once the made-up
      expect(pages, 'pages in the printed CV').toHaveLength(3);
      for (const [i, size] of pages.entries()) {
        expect(Math.abs(size.width - A4.width), `page ${i + 1} width ${size.width}pt vs A4 ${A4.width.toFixed(2)}pt`).toBeLessThan(2);
        expect(Math.abs(size.height - A4.height), `page ${i + 1} height ${size.height}pt vs A4 ${A4.height.toFixed(2)}pt`).toBeLessThan(2);
      }
    });
  }
});

test.describe('privacy page', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale].privacy;

    test(`every contents entry takes the reader to its section and lights up (${locale})`, async ({ page, isMobile }) => {
      test.setTimeout(300_000);
      const entries = page.getByRole('navigation', { name: t.tocL, exact: true }).getByRole('link');

      for (const [i, [title]] of t.sections.entries()) {
        await test.step(`${i + 1}. ${title}`, async () => {
          if (i === 0 || isMobile) {
            await visit(page, locale, '/privacy');
            await idle(page);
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
          await page.mouse.move(0, 0);

          const third = page.viewportSize()!.height / 3;
          await expect.poll(() => topOf(section), { message: `«${title}» scrolled up to the top third`, timeout: 20_000 }).toBeLessThanOrEqual(third);
          const top = await settledTop(section);
          expect(top, `«${title}»: top of the section once the scrolling stopped, px`).toBeGreaterThanOrEqual(0);
          expect(top, `«${title}»: top of the section once the scrolling stopped, px`).toBeLessThanOrEqual(third);
          await expect(heading).toBeInViewport({ ratio: 1 });
          expect(await isUncovered(heading), `«${title}»: the heading is not covered`).toBe(true);

          await expect.poll(() => litEntries(entries), { message: `only «${title}» is lit up in the contents` }).toEqual([i]);
        });
      }
    });

    test.describe(`read in a browser set to the page language (${locale})`, () => {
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
        await expect(page.getByRole('main'), 'nowhere says the visits are not counted').not.toContainText(
          locale === 'en' ? /No analytics|There are no analytics/ : /Аналітики на сайті немає|не рахує відвідування/);

        await idle(page);
        expect((await context.cookies()).map(c => c.name), 'cookies the site stored').toEqual([]);
      });
    });
  }
});

test.describe('404 page', () => {
  for (const locale of LOCALES) {
    const t = MESSAGES[locale].notFound;

    test(`shows the cat meme with its caption; with cats off the big cut-out «404» takes its place (${locale})`, async ({ page }) => {
      await visit(page, locale, '/oops', { status: 404 });
      const meme = page.getByRole('figure', { name: CAPTION_404[locale], exact: true });
      const photo = page.getByAltText(t.memeAlt, { exact: true });
      const caption = page.getByText(CAPTION_404[locale], { exact: true });
      const cutout = sel.cutout404(page);

      await expect(meme).toBeVisible();
      await expect(meme.getByRole('img', { name: t.memeAlt, exact: true })).toBeVisible();
      await expect.poll(() => pictureOf(photo), { message: 'the 404 cat picture has loaded' }).toEqual({ meme: MEME.notFound, loaded: true });
      await expect(caption).toBeVisible();
      await expect(cutout).toBeHidden();
      await expect(sel.rollingBalls(page).filter({ visible: true })).toHaveCount(0);
      const memeBox = await layoutBox(meme);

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
      await idle(page);
      const text = [
        page.getByRole('heading', { level: 1 }),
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
