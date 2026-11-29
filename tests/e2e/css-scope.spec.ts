import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import postcss from 'postcss';
import { test, expect, visit, waitForIdle, DEFAULT_LOCALE } from './support/fixtures';
import { PROJECTS } from '@/content/projects';

/* A page's stylesheet stays in the document after a client-side navigation (Next keeps it), so an unscoped rule in
   one page's CSS reaches every page visited afterwards. Found as a bug: case.css styled `.shot:nth-child(2)` with
   `grid-column:4 / span 9`, and the home book's page (whose picture is a `.shot`, second child) broke into twelve
   columns once a visitor came back from any case. */

/** Root class of each page stylesheet: the class on that page's <main>. */
const PAGE_ROOT: Record<string, string> = {
  'about.css': '.pg-about', 'case.css': '.pg-case', 'contact.css': '.pg-contact', 'cv.css': '.p-cv', 'lab.css': '.p-lab',
  'not-found.css': '.pg-404', 'privacy.css': '.pg-privacy', 'works.css': '.pg-works',
};
const PAGES_DIR = join(process.cwd(), 'src/styles/pages');

test.describe('page stylesheets stay on their page', () => {
  test.skip(({ isMobile }) => isMobile, 'reads files and one desktop layout: checked once');

  test('every rule of src/styles/pages/*.css is scoped to its page root', async () => {
    const files = (await readdir(PAGES_DIR)).filter(f => f.endsWith('.css'));
    expect(files.filter(f => !(f in PAGE_ROOT)), 'a new page stylesheet: add its root class to PAGE_ROOT').toEqual([]);
    const loose: string[] = [];
    for (const file of files) {
      const scope = PAGE_ROOT[file];
      postcss.parse(await readFile(join(PAGES_DIR, file), 'utf8')).walkRules(rule => {
        if (rule.parent?.type === 'atrule' && /keyframes$/i.test((rule.parent as postcss.AtRule).name)) return;
        for (const s of rule.selectors) if (!s.includes(scope)) loose.push(`${file}: ${s.trim()}`);
      });
    }
    expect(loose, 'selectors that would reach other pages').toEqual([]);
  });

  test('the home book keeps its page layout after a visit to a case and back', async ({ page }) => {
    await visit(page, DEFAULT_LOCALE, '/');
    await waitForIdle(page);
    const shot = page.locator('#book .pg .shot').first();
    const layout = () => shot.evaluate(el => {
      const pg = el.closest('.pg')!;
      return { pageColumns: getComputedStyle(pg).gridTemplateColumns.split(' ').length, shotWidth: Math.round(el.getBoundingClientRect().width) };
    });
    const before = await layout();
    expect(before.pageColumns, 'a book page is one column').toBe(1);

    // a client-side visit to a case loads case.css into this document; coming back keeps it there
    const slugs = PROJECTS.map(p => p.slug).join('|');
    const toCase = page.locator(PROJECTS.map(p => `a[href$="/works/${p.slug}"]`).join(', ')).first();
    await toCase.scrollIntoViewIfNeeded();
    await toCase.click();
    await expect(page).toHaveURL(new RegExp(`/works/(${slugs})$`));
    await waitForIdle(page);
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await waitForIdle(page);
    expect(await layout(), 'the same book page after the case').toEqual(before);
  });
});
