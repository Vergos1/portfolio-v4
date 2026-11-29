/* Accessibility of what a page shows only after the visitor does something, and of names a scan cannot judge.
   - axe, WCAG 2.1 A/AA, the same rules and known-bug exclusions as the page scans of a11y-motion-layout.spec.ts:
     a focused field, the brief's errors (with the error cat) and its thank-you card on the home page and on /contact,
     the opened FAQ answers, the works wall under every filter, the re-sorted and the packed lab grid, a lit entry
     of the privacy contents. No serious or critical violation in any of them.
   - Contrast where axe cannot measure it, from the colours the browser computes: the brief's placeholders (axe skips
     ::placeholder) and the toast's text (the toast lets clicks through, so axe only reports «incomplete»). At least 4.5:1.
   - The giant footer name is read once, as the word, and not as six separate letters.
   Expected texts come from the real messages. Every test also fails on console errors and uncaught page errors. */
import type { Locator, Page } from '@playwright/test';
import type AxeBuilder from '@axe-core/playwright';
import { test, expect, LOCALES, MESSAGES, sel, setCats, type Locale } from './support/fixtures';
import { open, seriousViolations } from './support/a11y-motion-layout.helpers';
import { textContrast } from './support/a11y-interaction.helpers';
import { briefForm, settled, type FormPlace } from './support/brief-form.page';
import { bringIntoView } from './support/lab.helpers';
import { labSel } from './support/lab.selectors';
import { litEntries } from './support/pages.helpers';

// several scans of heavy pages per test on a machine shared with other browsers: allow time, never retries
test.describe.configure({ timeout: 120_000 });
// axe judges the final state: with reduced motion everything is in place at once (a half-faded element would be misjudged)
test.use({ reducedMotion: 'reduce' });

/** A brief that passes the form's checks. */
const BRIEF: Record<Locale, { name: string; email: string; msg: string }> = {
  uk: { name: 'Олена Коваль', email: 'olena.koval@example.com', msg: 'Потрібен лендинг для пекарні до весни, з меню й мапою.' },
  en: { name: 'Olena Koval', email: 'olena.koval@example.com', msg: 'I need a landing page for a bakery by spring, with a menu and a map.' },
};

/** Tap on a touch screen, click elsewhere: the way the visitor of that project presses. */
const press = (target: Locator, touch: boolean) => (touch ? target.tap() : target.click());

/** Open a page and wait until it has hydrated (the header clock ticks only then), so presses reach their handlers. */
async function openHydrated(page: Page, locale: Locale, route: string) {
  await open(page, locale, route);
  await expect(sel.clock(page), 'the header clock ticks once the page is hydrated').toHaveText(/\d\d:\d\d$/);
}

/**
 * axe on the page as it is now, once its CSS transitions have run (a pressed filter button changes colour over
 * a moment; halfway colours would be misjudged). Every serious or critical violation is kept, labelled with the
 * state it was found in, so one run reports every state; the test checks the whole list at the end.
 */
function axeStates(page: Page, makeAxeBuilder: () => AxeBuilder, where: { locale: Locale; route: string }) {
  const found: string[] = [];
  const scan = (state: string) => test.step(`axe: ${state}`, async () => {
    // getAnimations() also starts the transitions a style change has only just asked for
    await page.evaluate(() => Promise.all(document.getAnimations()
      .filter(animation => animation instanceof CSSTransition)
      .map(transition => transition.finished.catch(() => undefined)))); // a transition cut short is over too
    found.push(...seriousViolations(await makeAxeBuilder().analyze(), where).map(line => `${state}: ${line}`));
  });
  return { found, scan };
}

/** A focused field, the errors after an empty send (with the error cat), then the thank-you card after a valid one. */
async function briefStates(page: Page, locale: Locale, place: FormPlace, touch: boolean, scan: (state: string) => Promise<void>) {
  const form = briefForm(page, locale, place);
  await form.submit.scrollIntoViewIfNeeded();
  await settled(form.submit);

  await form.field.name.focus();
  await expect(form.field.name).toBeFocused();
  await scan('a focused field of the brief');

  await press(form.submit, touch);
  await expect(form.text(form.t.errName)).toBeVisible();
  await scan('the brief with its errors and the error cat');

  const you = BRIEF[locale];
  await form.field.name.fill(you.name);
  await form.field.email.fill(you.email);
  await form.field.msg.fill(you.msg);
  await press(form.submit, touch);
  await expect(form.dialog).toBeVisible();
  await scan('the thank-you card of the brief');
}

test.describe('axe, WCAG 2.1 A/AA, after interaction', () => {
  for (const locale of LOCALES) {
    const m = MESSAGES[locale];

    test(`/ (${locale}): a focused field, the brief's errors and its thank-you card`, async ({ page, makeAxeBuilder, isMobile }) => {
      const axe = axeStates(page, makeAxeBuilder, { locale, route: '/' });
      await openHydrated(page, locale, '/');
      await briefStates(page, locale, 'home', isMobile, axe.scan);
      expect(axe.found).toEqual([]);
    });

    test(`/contact (${locale}): the FAQ answers, a focused field, the brief's errors and its thank-you card`, async ({ page, makeAxeBuilder, isMobile }) => {
      const axe = axeStates(page, makeAxeBuilder, { locale, route: '/contact' });
      await openHydrated(page, locale, '/contact');

      for (const question of m.contact.faq.map(([q]) => String(q))) {
        const summary = page.getByText(question, { exact: true });
        await press(summary, isMobile);
        await expect(summary.locator('xpath=ancestor::details[1]'), `the answer to «${question}» opens`).toHaveAttribute('open', '');
      }
      await axe.scan('every FAQ answer open');

      await briefStates(page, locale, 'contact', isMobile, axe.scan);
      expect(axe.found).toEqual([]);
    });

    test(`/works (${locale}): the wall under every filter`, async ({ page, makeAxeBuilder, isMobile }) => {
      const axe = axeStates(page, makeAxeBuilder, { locale, route: '/works' });
      await openHydrated(page, locale, '/works');

      const filters = page.getByRole('group', { name: m.works.fLabel, exact: true }).getByRole('button');
      await expect(filters.first()).toBeVisible();
      for (const filter of [...(await filters.all()).slice(1), filters.first()]) { // every type, then «all» again
        const label = (await filter.innerText()).replace(/\s+/g, ' ').trim();
        await press(filter, isMobile);
        await expect(filter).toHaveAttribute('aria-pressed', 'true');
        await axe.scan(`the works filtered by «${label}»`);
      }
      expect(axe.found).toEqual([]);
    });

    test(`/lab (${locale}): the Flip grid sorted by name and packed densely`, async ({ page, makeAxeBuilder, isMobile }) => {
      const axe = axeStates(page, makeAxeBuilder, { locale, route: '/lab' });
      await openHydrated(page, locale, '/lab');

      const demo = labSel.demo(page, m.lab.d4t);
      await bringIntoView(demo);
      const bar = demo.getByRole('group', { name: m.lab.d4bar, exact: true });
      for (const name of [m.lab.d4s3, m.lab.d4s4]) {
        await press(bar.getByRole('button', { name, exact: true }), isMobile);
        await expect(bar.getByRole('button', { name, exact: true, pressed: true })).toBeVisible();
        await axe.scan(`the Flip grid with «${name}» pressed`);
      }
      expect(axe.found).toEqual([]);
    });

    test(`/privacy (${locale}): a lit entry of the contents`, async ({ page, makeAxeBuilder, isMobile }) => {
      const axe = axeStates(page, makeAxeBuilder, { locale, route: '/privacy' });
      await openHydrated(page, locale, '/privacy');

      const entries = page.getByRole('navigation', { name: m.privacy.tocL, exact: true }).getByRole('link');
      const pick = 1;
      await press(entries.nth(pick), isMobile);
      await page.mouse.move(0, 0); // no hover: what lights up is the page's own highlight
      await expect.poll(() => litEntries(entries), { message: 'the picked entry lights up', timeout: 20_000 }).toEqual([pick]);
      await axe.scan('a lit entry of the contents');
      expect(axe.found).toEqual([]);
    });
  }
});

/* ---------- contrast axe cannot measure ---------- */

/** WCAG 2.1 AA for text of this size (1.4.3). */
const AA_TEXT = 4.5;

test.describe('contrast axe cannot measure', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] }); // the copy buttons write to the clipboard

  for (const locale of LOCALES) {
    const m = MESSAGES[locale];

    // axe does not look at ::placeholder text at all
    test(`the brief's placeholders, on the home page and on /contact (${locale})`, async ({ page }) => {
      for (const place of ['home', 'contact'] as const) {
        await open(page, locale, place === 'home' ? '/' : '/contact');
        const form = briefForm(page, locale, place);
        const fields = place === 'home' ? [form.field.email] : [form.field.email, form.field.msg];
        for (const field of fields) {
          await expect(field, 'the field shows a hint').toHaveAttribute('placeholder', /\S/);
          expect(await textContrast(field, '::placeholder'), `placeholder «${await field.getAttribute('placeholder')}» (${place})`)
            .toBeGreaterThanOrEqual(AA_TEXT);
        }
      }
    });

    // the toast lets clicks through (pointer-events: none), so axe cannot tell what lies under its text.
    // A copied contact answers with a toast: on paper beside a cat, or on lime without one when the cats are off.
    for (const cats of ['on', 'off'] as const) {
      test(`the toast ${cats === 'on' ? 'with' : 'without'} a cat (${locale})`, async ({ page, isMobile }) => {
        if (cats === 'off') await setCats(page, 'off', { via: 'storage' });
        await openHydrated(page, locale, '/contact');
        await press(page.getByRole('main').getByRole('button', { name: new RegExp(`^${m.common.copy} `) }).first(), isMobile);
        const text = sel.toast(page).getByText(m.common.copyOk, { exact: true });
        await expect(text).toBeVisible();
        expect(await textContrast(text), `the toast «${m.common.copyOk}»`).toBeGreaterThanOrEqual(AA_TEXT);
      });
    }
  }
});

/* ---------- names ---------- */

test.describe('names', () => {
  for (const locale of LOCALES) {
    const { fnameLabel } = MESSAGES[locale].common;

    test(`the giant footer name is read once, as the word «${fnameLabel}» (${locale})`, async ({ page }) => {
      await open(page, locale, '/');
      const name = page.getByRole('contentinfo').getByText(fnameLabel, { exact: true });
      await expect(name, `«${fnameLabel}» on its own in the footer`).toHaveCount(1);
      // the block of the giant name: the word once, and none of its letters on their own
      expect(await name.locator('xpath=..').ariaSnapshot(), 'what a screen reader gets from the giant name').toBe(`- text: ${fnameLabel}`);
    });
  }
});
