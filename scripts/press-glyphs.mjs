#!/usr/bin/env node
/* «Відбиток» glyph generator (dev only): npm run glyphs:press
   Outlines Dela Gothic One (SIL OFL 1.1, design/source-assets/fonts) into SVG path data for the press overlay,
   so the masthead and the rubber stamp are paths, never text (text on the sheet would compete for LCP):
   - masthead per language = common.logo + common.logoZ, drawn with the geometry of the header .logo
     (site.css) scaled from 18 px: line-height 1.55, word gap 10px, tag padding 0 6px, tag rotate(-4deg);
   - stamp glyph table = every character of press.built / press.unit / press.misprint, digits, «,» «.» and space.
   The copy is read from design/prototype/assets/content.js and must be the same in messages/*.json (the Next app):
   the script stops if they differ. The result replaces the block between the press-glyphs markers in
   design/prototype/assets/transition.js and is written to src/constants/press-glyphs.ts (loaded lazily by the app).
   Re-run whenever that copy changes. Units: 1000 per em, y down, baseline at 0. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONT = path.join(ROOT, 'design/source-assets/fonts/DelaGothicOne-Regular.ttf');
const CONTENT = path.join(ROOT, 'design/prototype/assets/content.js');
const TARGET = path.join(ROOT, 'design/prototype/assets/transition.js');
const TARGET_TS = path.join(ROOT, 'src/constants/press-glyphs.ts');
const MESSAGES = lang => path.join(ROOT, `messages/${lang}.json`);
const START = '/* press-glyphs:start */', END = '/* press-glyphs:end */';

const LOGO = { size: 18, lineHeight: 1.55, gap: 10, padX: 6, rotate: -4 };
const STAMP_EXTRA = '0123456789,. ';

const buf = fs.readFileSync(FONT);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const K = 1000 / font.unitsPerEm;
const ASC = font.tables.hhea.ascender * K, DESC = -font.tables.hhea.descender * K;

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(CONTENT, 'utf8'), sandbox, { filename: 'content.js' });
const COMMON = sandbox.window.CONTENT.common;

const round = v => Math.round(v);
const glyphOf = ch => {
  const g = font.charToGlyph(ch);
  if (!g || g.index === 0) throw new Error(`Dela Gothic One has no glyph for ${JSON.stringify(ch)}`);
  return g;
};
const pathData = p => p.toPathData({ decimalPlaces: 0, flipY: false });
const rotate = (p, deg, cx, cy) => {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (const cmd of p.commands) for (const [kx, ky] of [['x', 'y'], ['x1', 'y1'], ['x2', 'y2']]) {
    if (!(kx in cmd)) continue;
    const dx = cmd[kx] - cx, dy = cmd[ky] - cy;
    cmd[kx] = cx + dx * c - dy * s; cmd[ky] = cy + dx * s + dy * c;
  }
  return p;
};
const text = (s, x = 0) => { [...s].forEach(glyphOf); return font.getPath(s, x, 0, 1000, { kerning: true }); };
const advance = s => font.getAdvanceWidth(s, 1000, { kerning: true });

const LINE = LOGO.lineHeight * 1000, HALF = (LINE - ASC - DESC) / 2, TOP = round(-(ASC + HALF));
function masthead(lang) {
  const w1 = common(lang, 'logo'), w2 = common(lang, 'logoZ');
  const pad = LOGO.padX / LOGO.size * 1000, W1 = round(advance(w1)), W2 = round(advance(w2) + pad * 2);
  const cx = W2 / 2, cy = TOP + LINE / 2;
  const tag = new opentype.Path();
  tag.moveTo(0, TOP); tag.lineTo(W2, TOP); tag.lineTo(W2, TOP + LINE); tag.lineTo(0, TOP + LINE); tag.close();
  return {
    words: [w1, w2], top: TOP, h: LINE, gap: +(LOGO.gap / LOGO.size).toFixed(4),
    w1: { w: W1, d: pathData(text(w1)) },
    w2: { w: W2, d: pathData(rotate(text(w2, pad), LOGO.rotate, cx, cy)), tag: pathData(rotate(tag, LOGO.rotate, cx, cy)) },
  };
}

function stampTable(langs) {
  const chars = new Set(STAMP_EXTRA);
  for (const lang of langs) for (const k of ['built', 'unit', 'misprint']) for (const ch of press(lang, k)) chars.add(ch);
  const g = {};
  for (const ch of [...chars].sort()) {
    const gl = glyphOf(ch);
    g[ch] = ch === ' ' ? [round(gl.advanceWidth * K)] : [round(gl.advanceWidth * K), pathData(gl.getPath(0, 0, 1000))];
  }
  return { top: round(-(ASC - (ASC + DESC - 1000) / 2)), h: 1000, g };
}

function common(lang, key) { const v = COMMON[lang] && COMMON[lang][key]; if (!v) throw new Error(`content.js: common.${lang}.${key} is missing`); return v; }
function press(lang, key) { const v = common(lang, 'press')[key]; if (!v) throw new Error(`content.js: common.${lang}.press.${key} is missing`); return v; }

const langs = ['uk', 'en'];

// the Next app prints the same outlines: its copy must be the prototype's
for (const lang of langs) {
  const m = JSON.parse(fs.readFileSync(MESSAGES(lang), 'utf8'));
  const pairs = [['common.logo', m.common?.logo, common(lang, 'logo')], ['common.logoZ', m.common?.logoZ, common(lang, 'logoZ')]]
    .concat(['built', 'unit', 'misprint'].map(k => [`press.${k}`, m.press?.[k], press(lang, k)]));
  for (const [key, app, proto] of pairs) {
    if (app !== proto) throw new Error(`messages/${lang}.json ${key} is ${JSON.stringify(app)}, content.js has ${JSON.stringify(proto)}: make them the same`);
  }
}

const data = {
  mast: Object.fromEntries(langs.map(l => [l, masthead(l)])),
  stamp: stampTable(langs),
  words: Object.fromEntries(langs.map(l => [l, { built: press(l, 'built'), unit: press(l, 'unit'), misprint: press(l, 'misprint') }])),
};

const block = `${START}
  // Generated by scripts/press-glyphs.mjs from Dela Gothic One (SIL OFL 1.1). Do not edit by hand.
  const GLYPHS = ${JSON.stringify(data)};
  ${END}`;
const src = fs.readFileSync(TARGET, 'utf8');
const a = src.indexOf(START), b = src.indexOf(END);
if (a < 0 || b < a) throw new Error(`${path.relative(ROOT, TARGET)}: press-glyphs markers not found`);
fs.writeFileSync(TARGET, src.slice(0, a) + block + src.slice(b + END.length));

const ts = `/* Generated by scripts/press-glyphs.mjs from Dela Gothic One (SIL OFL 1.1). Do not edit by hand: change the copy
   (common.logo, common.logoZ, press.built, press.unit, press.misprint in messages/*.json and the prototype's content.js)
   and run \`npm run glyphs:press\`. Not in the @/constants barrel: the server builds the boot script from the mastheads
   (constants/press-boot.ts) and the browser loads the whole table lazily (lib/press.dom.ts). */
import type { PressGlyphs } from '@/types';

export const PRESS_GLYPHS: PressGlyphs = ${JSON.stringify(data)};
`;
fs.writeFileSync(TARGET_TS, ts);
console.log(`press glyphs: ${Object.keys(data.stamp.g).length} stamp glyphs, mastheads ${langs.join('/')}, ${block.length} bytes -> ${path.relative(ROOT, TARGET)}, ${path.relative(ROOT, TARGET_TS)}`);
