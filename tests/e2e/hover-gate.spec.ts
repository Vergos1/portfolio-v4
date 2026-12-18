/* Hover effects only where the pointer can hover. A tap on a phone sets :hover and leaves it on until the next tap
   elsewhere, so every :hover rule sits inside @media (hover:hover) (primary input hovers: mouse, trackpad), in the site
   and in the approved prototype alike, and a script reacts to a hovering pointer only through onHover (src/lib/hover.ts),
   which ignores fingers. */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import postcss from 'postcss';
import { test, expect, visit, waitForIdle } from './support/fixtures';

const ROOT = process.cwd();
const PROTOTYPE = join(ROOT, 'design/prototype');
/** (hover:hover) with or without spaces, alone or with more conditions; any-hover does not count */
const HOVER_GATE = /(^|[^-\w])hover\s*:\s*hover/;
const HOVER_HELPER = 'src/lib/hover.ts';

async function filesIn(dir: string, exts: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== 'node_modules' && !entry.name.startsWith('_')) out.push(...await filesIn(path, exts)); }
    else if (exts.includes(extname(entry.name))) out.push(path);
  }
  return out;
}

function ungated(css: string, where: string): string[] {
  const loose: string[] = [];
  postcss.parse(css).walkRules(rule => {
    const hovered = rule.selectors.filter(s => s.includes(':hover'));
    if (!hovered.length) return;
    for (let p = rule.parent as postcss.Container | undefined; p; p = p.parent as postcss.Container | undefined) {
      if (p.type === 'atrule' && (p as postcss.AtRule).name === 'media' && HOVER_GATE.test((p as postcss.AtRule).params)) return;
    }
    for (const s of hovered) loose.push(`${where}: ${s.trim()}`);
  });
  return loose;
}

const styleBlocks = (html: string) => [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]);

test.describe('hover only where the pointer hovers', () => {
  test.skip(({ isMobile }) => isMobile, 'reads source files: checked once');

  test('every :hover rule of the site sits inside @media (hover:hover)', async () => {
    const loose: string[] = [];
    for (const file of await filesIn(join(ROOT, 'src'), ['.css'])) loose.push(...ungated(await readFile(file, 'utf8'), relative(ROOT, file)));
    expect(loose, 'hover rules a tap on a phone would leave stuck').toEqual([]);
  });

  test('the prototype gates its hovers the same way', async () => {
    test.skip(!existsSync(PROTOTYPE), 'the prototype is not in this checkout (design/ is not versioned)');
    const loose: string[] = [];
    for (const file of await filesIn(PROTOTYPE, ['.css', '.html'])) {
      const text = await readFile(file, 'utf8'), where = relative(ROOT, file);
      for (const css of file.endsWith('.html') ? styleBlocks(text) : [text]) loose.push(...ungated(css, where));
    }
    expect(loose, 'prototype hover rules a tap would leave stuck').toEqual([]);
  });

  test('scripts react to hovering only through onHover', async () => {
    const loose: string[] = [];
    for (const file of await filesIn(join(ROOT, 'src'), ['.ts', '.tsx'])) {
      const where = relative(ROOT, file).replaceAll('\\', '/');
      if (where === HOVER_HELPER) continue;
      const text = await readFile(file, 'utf8');
      for (const ev of ['mouseenter', 'mouseleave', 'mouseover', 'mouseout', 'onMouseEnter', 'onMouseLeave', 'onMouseOver']) if (text.includes(ev)) loose.push(`${where}: ${ev}`);
    }
    expect(loose, 'a mouse event fires on a tap too: use onHover from src/lib/hover.ts').toEqual([]);
  });
});

test.describe('a tap leaves no hover behind', () => {
  test.skip(({ isMobile }) => !isMobile, 'touch screens only');

  test('a tapped price tag keeps its tilt and size', async ({ page }) => {
    await visit(page, 'uk');
    await waitForIdle(page);
    const tag = page.locator('#rack .ptag').first();
    await tag.scrollIntoViewIfNeeded();
    const pose = () => tag.evaluate(el => {
      const m = new DOMMatrix(getComputedStyle(el).transform);
      return { angle: Math.round(Math.atan2(m.b, m.a) * 180 / Math.PI * 10) / 10, scale: Math.round(Math.hypot(m.a, m.b) * 100) / 100 };
    });
    // the tags drop in on an elastic ease: wait until the first one rests at its own tilt
    await expect.poll(pose, { timeout: 10_000 }).toEqual({ angle: -3, scale: 1 });
    await tag.tap();
    await page.waitForTimeout(800); // a hover pose would be reached in .4s
    expect(await pose(), 'the tag after a tap').toEqual({ angle: -3, scale: 1 });
  });
});
