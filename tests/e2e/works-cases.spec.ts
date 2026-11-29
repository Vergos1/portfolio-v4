/* «Роботи» and the case pages, in both languages, on desktop and on mobile:
   - the filter: a count per type, exactly the matching cards, «all» brings every card back;
   - the wall: every card shows its project and links to its case; the first and the last card open it;
   - every case: title, facts, stack, task, what I did, results, the collage of prints (each opens the viewer), the NDA block (bot only),
     the quote (only where the project has one) and «next project» with its number in the series;
   - «next project» behind the press's orange sheet (folio and next title), and without the sheet under reduced motion.
   Expected values come from the project data (src/content/projects.ts) and messages/*.json, not from guesses.
   Every test also fails on console errors and uncaught page errors (the `page` fixture). */
import type { Locator, Page } from '@playwright/test';
import { caseTitle } from '@/config';
import { PROJECTS } from '@/content/projects';
import type { ProjectType } from '@/types';
import { test, expect as baseExpect, LOCALES, MESSAGES, path, sel, visit, waitForIdle, type Locale } from './support/fixtures';
import { escapeRegExp } from './support/i18n';
import { plural } from './support/brief-form.page';
import { casesSel } from './support/works-cases.selectors';

/* Pages here animate in (GSAP), decode up to six optimised images and switch routes behind a 0.7 s sheet.
   On a loaded machine (parallel workers, other suites) that takes far longer than on a quiet one, so the waits
   are generous. Passing assertions return as soon as they hold; only a real failure waits the full time. */
test.describe.configure({ timeout: 120_000 });
const expect = baseExpect.configure({ timeout: 15_000 });
const idle = (page: Page) => waitForIdle(page, { timeout: 45_000 });

/* ---------- expected content ---------- */

const TOTAL = PROJECTS.length;
const pad = (n: number) => String(n).padStart(2, '0');
/** «02/08»: place of the case at `index` (0-based) in the series. */
const numberOf = (index: number) => `${pad(index + 1)}/${pad(TOTAL)}`;

/** The cases of one language in site order, read straight from the project data. */
const casesFor = (locale: Locale) => PROJECTS.map(data => ({ ...data, ...data[locale] }));
type Case = ReturnType<typeof casesFor>[number];

/** Filter order: «all», then the project types in the order of their labels (common.types). */
const TYPES = Object.keys(MESSAGES.uk.common.types) as ProjectType[];
const countOf = (type: ProjectType) => PROJECTS.filter(p => p.type === type).length;

/* ---------- helpers ---------- */

/** Accessible name of a heading made of plain words and a cut-out word («Що БОЛІЛО»), in any letter case. */
const titled = (plain: string, cut: string) => new RegExp(`^${escapeRegExp(plain)}\\s+${escapeRegExp(cut)}$`, 'i');

/** Starts with this text (accessible names of links that carry more text after it). */
const startsWith = (text: string) => new RegExp(`^${escapeRegExp(text)}`);

/** A visitor's press: a tap on the touch project, a click on desktop. */
const press = (target: Locator, touch: boolean) => (touch ? target.tap() : target.click());

/** Ready for a visitor's clicks: network quiet, fonts loaded, and the header clock ticking (it only starts after hydration). */
async function interactive(page: Page) {
  await idle(page);
  await expect(sel.clock(page)).toHaveText(/\d\d:\d\d$/);
}

/** The picture is on screen and decoded (not broken, not left lazy). `file` is the source picture it must show. */
async function expectPicture(img: Locator, file: string) {
  await img.scrollIntoViewIfNeeded();
  await expect(img).toBeVisible();
  await expect(img).toHaveJSProperty('complete', true, { timeout: 30_000 });
  await expect(img).not.toHaveJSProperty('naturalWidth', 0);
  await expect.poll(() => img.evaluate(el => decodeURIComponent((el as HTMLImageElement).currentSrc))).toContain(file);
}

for (const locale of LOCALES) {
  const t = MESSAGES[locale];
  const cases = casesFor(locale);
  const caseHref = (slug: string) => path(locale, `/works/${slug}`);
  /** «Next project 02/08 …» link of a case page; the number is the place of the next case. */
  const nextLink = (page: Page, nextIndex: number) =>
    page.getByRole('main').getByRole('link', { name: startsWith(`${t.case.next} ${numberOf(nextIndex)}`) });

  /* ---------- works page ---------- */

  test.describe(`works page (${locale})`, () => {
    const filterLabel = (f: 'all' | ProjectType) => (f === 'all' ? t.works.fAll : t.works[`f${f}` as const]);
    const wallOf = (page: Page) => page.getByRole('region', { name: t.works.wallLabel, exact: true });
    const cardOf = (page: Page, title: string) =>
      wallOf(page).getByRole('link').filter({ has: page.getByRole('heading', { level: 3, name: title, exact: true }) });

    test('filters show a count per type and exactly the matching cards, «all» brings all back', async ({ page, hasTouch }) => {
      await visit(page, locale, '/works');
      await expect(page).toHaveTitle(t.works.title);

      const filters = page.getByRole('group', { name: t.works.fLabel, exact: true });
      const wall = wallOf(page);
      const counter = page.getByText(new RegExp(`^\\d+\\s*${escapeRegExp(t.works.cntL)}$`));
      const button = (f: 'all' | ProjectType) => filters.getByRole('button', { name: new RegExp(`^${escapeRegExp(filterLabel(f))}\\s*\\d+$`) });
      const used = TYPES.filter(type => countOf(type) > 0);

      // a button for every type that has projects, in order, each with its number of projects
      await expect(filters.getByRole('button')).toHaveText([
        new RegExp(`^${escapeRegExp(t.works.fAll)}\\s*${TOTAL}$`),
        ...used.map(type => new RegExp(`^${escapeRegExp(filterLabel(type))}\\s*${countOf(type)}$`)),
      ]);

      const expectShown = async (f: 'all' | ProjectType) => {
        const shown = cases.filter(c => f === 'all' || c.type === f);
        const pressed = filters.getByRole('button', { pressed: true });
        await expect(pressed).toHaveCount(1);
        await expect(pressed).toHaveText(startsWith(filterLabel(f)));
        await expect(wall.getByRole('link')).toHaveCount(shown.length);
        for (const c of cases) {
          const title = wall.getByRole('heading', { level: 3, name: c.title, exact: true, includeHidden: true });
          if (shown.includes(c)) await expect(title, `${c.slug} is shown for «${f}»`).toBeVisible();
          else await expect(title, `${c.slug} is hidden for «${f}»`).toBeHidden();
        }
        await expect(counter).toHaveText(new RegExp(`^${pad(shown.length)}\\s*${escapeRegExp(t.works.cntL)}$`));
      };

      await expectShown('all');
      await interactive(page);
      const order: ('all' | ProjectType)[] = [...used, 'all'];
      for (const f of order) {
        // a press before hydration would be lost, so retry it; a second press on the active filter changes nothing
        await expect(async () => {
          await press(button(f), hasTouch);
          await expect(button(f)).toHaveAttribute('aria-pressed', 'true', { timeout: 3_000 });
        }).toPass({ timeout: 30_000 });
        await expectShown(f);
      }
      await idle(page);
    });

    test('every card shows its project and links to its case', async ({ page }) => {
      await visit(page, locale, '/works');
      await expect(wallOf(page).getByRole('link')).toHaveCount(TOTAL);

      for (const c of cases) {
        const card = cardOf(page, c.title);
        await expect(card).toHaveAttribute('href', caseHref(c.slug));
        await expect(card).toContainText(t.common.types[c.type]);
        await expect(card).toContainText(String(c.year));
        await expect(card).toContainText(c.client);
        await expect(card).toContainText(c.result.big);
        if (c.nda) await expect(card).toContainText(t.works.ndaMark);
        else await expect(card).not.toContainText(t.works.ndaMark);
        await expectPicture(card.getByRole('img', { name: `${c.title}: ${c.client}`, exact: true }), c.cover);
      }
      await idle(page);
    });

    /** A visitor presses a card (the press scrolls it into view first) and lands on its case, at the top of it. */
    const opens = async (page: Page, touch: boolean, c: Case) => {
      await visit(page, locale, '/works');
      await interactive(page);
      await press(cardOf(page, c.title), touch);
      await expect(page).toHaveURL(caseHref(c.slug));
      const title = page.getByRole('heading', { level: 1, name: c.title, exact: true });
      await expect(title).toBeVisible();
      await expect(title, 'the case opens at its top').toBeInViewport();
      await idle(page);
    };

    test('the first card opens its case', async ({ page, hasTouch }) => {
      await opens(page, hasTouch, cases[0]);
    });

    // the phone's one-column wall puts the last card ~3500 px down: the case is opened from deep down the page
    // (the other pages reached that way: motion-lifecycle.spec.ts)
    test('the last card opens its case after scrolling down the wall', async ({ page, hasTouch }) => {
      await opens(page, hasTouch, cases[TOTAL - 1]);
    });
  });

  /* ---------- case pages ---------- */

  test.describe(`case pages (${locale})`, () => {
    cases.forEach((c, i) => {
      const nextIndex = (i + 1) % TOTAL;
      const nx = cases[nextIndex];

      test(`${c.slug}: the whole case is shown`, async ({ page }) => {
        await visit(page, locale, `/works/${c.slug}`);
        await expect(page).toHaveTitle(caseTitle(c.title, c.role, t.common.person.name));
        const main = page.getByRole('main');

        // head: place in the series, title, lead
        await expect(main.getByText(numberOf(i), { exact: true })).toBeVisible();
        const head = main.getByRole('region', { name: c.title, exact: true });
        await expect(head.getByRole('heading', { level: 1, name: c.title, exact: true })).toBeVisible();
        await expect(head.getByText(c.short, { exact: true })).toBeVisible();

        // facts strip
        await expect(main.getByRole('term')).toHaveText([t.case.lClient, t.case.lType, t.case.lYear, t.case.lRole, t.case.lTerm]);
        await expect(main.getByRole('definition')).toHaveText([c.client, t.common.types[c.type], String(c.year), c.role, c.term]);

        // stack: every tool on its own label
        const tools = c.stack.split(',').map(s => s.trim());
        for (const tool of tools) await expect(main.getByText(tool, { exact: true })).toBeVisible();

        // cover print
        const cover = main.getByRole('figure', { name: `${c.title}, ${c.year} ${t.case.cover}`, exact: true });
        await expectPicture(cover.getByRole('img', { name: `${c.title}: ${c.client}`, exact: true }), c.cover);

        // 01 what hurt, with the short version on the side
        const task = main.getByRole('region', { name: titled(t.case.tA, t.case.tB) });
        await expect(task.getByText(c.task, { exact: true })).toBeVisible();
        const aside = task.getByRole('complementary');
        await expect(aside).toContainText(t.case.shortH);
        await expect(aside).toContainText(c.role);
        await expect(aside).toContainText(c.short);

        // 02 what I did, point by point
        const did = main.getByRole('region', { name: titled(t.case.dA, t.case.dB) }).getByRole('listitem');
        await expect(did).toHaveCount(c.did.length);
        await expect(did).toContainText(c.did);

        // 03 results: the two numbers, the timeline, the stack, the client
        const results = main.getByRole('region', { name: titled(t.case.rA, t.case.rB) });
        await expect(results.getByRole('heading', { level: 3 })).toHaveText([c.result.label, ...(c.result2 ? [c.result2.label] : []), c.role]);
        // a case without a before and after has a lead of its own
        await expect(results.getByText(c.rLead ?? t.case.rLead, { exact: true })).toBeVisible();
        for (const text of [c.result.big, ...(c.result2 ? [c.result2.big] : []), c.term, c.stack, c.client, String(c.year)]) {
          await expect(results.getByText(text, { exact: true })).toBeVisible();
        }
        await expect(results.getByText(new RegExp(`^${tools.length}\\s*${escapeRegExp(plural(t.case.rTools, tools.length, locale))}$`))).toBeVisible();

        // the collage: the film's print (its poster and the button that plays it in the viewer), then the screens;
        // every print is a button that opens the viewer (case-templates.spec.ts covers the viewer itself)
        const screens = main.getByRole('region', { name: titled(t.case.sA, t.case.sB) });
        await expect(screens.getByRole('figure')).toHaveCount(c.shots.length + (c.film ? 1 : 0));
        if (c.film) {
          // its caption: «Відео» and «Дивитися» (a phone keeps only «Відео»)
          const film = screens.getByRole('figure', { name: new RegExp(`^${escapeRegExp(t.case.film)}( ${escapeRegExp(t.case.filmPlay)})?$`) });
          await expectPicture(film.getByRole('img', { name: `${c.title}: ${t.case.filmAlt}`, exact: true }), c.film.poster);
          await expect(film.getByRole('button', { name: t.case.openFilm, exact: true })).toBeVisible();
        }
        for (const [k, shot] of c.shots.entries()) {
          const figure = screens.getByRole('figure', { name: `${t.case.shot} ${pad(k + 1)}`, exact: true });
          await expectPicture(figure.getByRole('img', { name: `${c.title}: ${t.case.shot.toLowerCase()} ${k + 1}`, exact: true }), shot);
          const open = t.case.openShot.replace('{n}', String(k + 1)).replace('{m}', String(c.shots.length));
          await expect(figure.getByRole('button', { name: open, exact: true })).toBeVisible();
        }
        await expect(cover.getByRole('button', { name: t.case.openCover, exact: true })).toBeVisible();

        // 05 the NDA block: only for a project with an NDA cover (the bot), with both covers
        const nda = main.getByRole('region', { name: titled(t.case.nA, t.case.nB) });
        if (c.nda) {
          const covers = [[t.case.nMain, c.cover], [t.case.nNda, c.nda]] as const;
          await expect(nda.getByRole('figure')).toHaveCount(covers.length);
          for (const [label, file] of covers) {
            const figure = nda.getByRole('figure', { name: label, exact: true });
            await expectPicture(figure.getByRole('img', { name: `${c.title}: ${label.toLowerCase()}`, exact: true }), file);
          }
          await expect(nda.getByRole('figure', { name: t.case.nNda, exact: true }).getByText('NDA', { exact: true })).toBeVisible();
          if (c.ndaNote) await expect(nda.getByText(c.ndaNote, { exact: true })).toBeVisible();
          await expect(nda.getByRole('listitem')).toHaveText(t.case.nList);
        } else {
          await expect(nda).toHaveCount(0);
        }

        // the client's quote: only where the project has one
        const quote = main.getByRole('region', { name: t.case.quoteLabel, exact: true });
        if (c.quote) {
          await expect(quote.getByRole('blockquote')).toContainText(c.quote.text);
          await expect(quote.getByRole('blockquote')).toContainText(c.quote.who);
        } else {
          await expect(quote).toHaveCount(0);
          await expect(main.getByRole('blockquote')).toHaveCount(0);
        }

        // next project: its place in the series (the last case leads back to the first), title, lead, cover
        const next = nextLink(page, nextIndex);
        await expect(next).toHaveCount(1);
        await expect(next).toHaveAttribute('href', caseHref(nx.slug));
        await expect(next).toContainText(nx.title);
        await expect(next).toContainText(nx.short);
        await expectPicture(next.locator('img'), nx.cover);

        // the way back to all work
        await expect(main.getByRole('link', { name: t.common.back, exact: true })).toHaveAttribute('href', path(locale, '/works'));
        await idle(page);
      });
    });
  });

  /* ---------- next project: the transition ---------- */

  test.describe(`next project (${locale})`, () => {
    test('opens the next case behind the transition sheet, and the last case leads to the first', async ({ page, hasTouch }) => {
      const start = TOTAL - 2; // two steps: the last case, then round to the first
      await visit(page, locale, `/works/${cases[start].slug}`);

      for (const to of [start + 1, (start + 2) % TOTAL]) {
        const nx = cases[to];
        const heading = page.getByRole('heading', { level: 1, name: nx.title, exact: true });
        await interactive(page);
        await press(nextLink(page, to), hasTouch);

        // the orange sheet slides over the page, printing the next case's folio and title…
        await expect(casesSel.transition(page)).toBeVisible();
        await expect(casesSel.transitionTitle(page)).toHaveText(nx.title);
        await expect(casesSel.transitionFolio(page)).toHaveText(`${String(to + 1).padStart(2, '0')}/${String(TOTAL).padStart(2, '0')}`);
        // …the next case opens…
        await expect(page).toHaveURL(caseHref(nx.slug));
        await expect(heading).toBeVisible();
        // …and the sheet is gone: nothing covers the page any more
        await expect(casesSel.transition(page)).toHaveCount(0);
        await heading.click({ trial: true });
      }
      await idle(page);
    });
  });

  test.describe(`next project with reduced motion (${locale})`, () => {
    test.use({ reducedMotion: 'reduce' });

    test('opens the next case straight away, without the transition sheet', async ({ page, hasTouch }) => {
      const last = TOTAL - 1;
      await visit(page, locale, `/works/${cases[last].slug}`);
      await interactive(page);
      await press(nextLink(page, 0), hasTouch);
      // with motion the sheet would already be up when the press returns
      expect(await casesSel.transition(page).count(), 'transition sheet right after the press').toBe(0);
      await expect(page).toHaveURL(caseHref(cases[0].slug));
      await expect(page.getByRole('heading', { level: 1, name: cases[0].title, exact: true })).toBeVisible();
      await expect(casesSel.transition(page)).toHaveCount(0);
      await idle(page);
    });
  });
}

/* The first screen of «Роботи» is its first covers: either can be the largest paint depending on the width, so both
   load eagerly with high priority and the rest lazily (next/image: eager + fetchPriority, not preload). Found as a
   bug: they were preloaded but still lazy, and Next warned that the LCP image was lazy. */
test('the works wall loads its first covers eagerly and the rest lazily', async ({ page }) => {
  await visit(page, 'uk', '/works');
  const covers = await page.locator('.wall .wcard .cv img').evaluateAll(imgs =>
    imgs.map(img => [(img as HTMLImageElement).loading, (img as HTMLImageElement).fetchPriority]));
  baseExpect(covers.slice(0, 2), 'the first two covers').toEqual([['eager', 'high'], ['eager', 'high']]);
  baseExpect(covers.slice(2).every(([loading]) => loading === 'lazy'), 'the covers below the first screen').toBe(true);
});
