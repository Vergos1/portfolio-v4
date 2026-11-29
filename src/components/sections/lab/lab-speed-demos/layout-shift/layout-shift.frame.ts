import { LAB_LAYOUT_SHIFT as C } from '@/constants';
import type { LabDemoContext } from '@/types';

export type Families = { d: string; t: string; m: string };
export type Faces = { css: string; links: string };

export const esc = (s: unknown) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const unq = (s: string) => s.trim().replace(/^["']|["']$/g, '');
export const firstFamily = (v: string) => unq(getComputedStyle(document.documentElement).getPropertyValue(v).split(',')[0] || '');

/** The site's own @font-face rules, copied as text: same origin, so the files come from cache. Relative urls resolved against their sheet. */
export function fontFaces(families: string[]): Faces {
  let css = '', links = '';
  for (const sh of document.styleSheets) {
    let rules: CSSRuleList;
    try { rules = sh.cssRules; } catch {
      // a font stylesheet from another origin can't be read: link the same url, the browser serves it from cache
      if (sh.href && /fonts\.googleapis\.com/.test(sh.href)) links += `<link rel="stylesheet" href="${esc(sh.href)}">`;
      continue;
    }
    for (const r of rules) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const fam = unq(r.style.getPropertyValue('font-family'));
      if (!families.includes(fam)) continue;
      css += r.cssText.replace(/url\((["']?)([^"')]+)\1\)/g, (_m, _q, u: string) => `url("${new URL(u, sh.href || document.baseURI).href}")`) + '\n';
    }
  }
  return { css, links };
}

type DocOptions = { reserve: boolean; t: LabDemoContext['t']; raw: LabDemoContext['raw']; lang: string; fam: Families; faces: Faces };

export function pageDoc({ reserve, t, raw, lang, fam, faces }: DocOptions): string {
  const F = { d: `"${fam.d}","Arial Black",sans-serif`, t: `"${fam.t}",Arial,sans-serif`, m: `"${fam.m}",ui-monospace,monospace` };
  const [cartA, cartB] = t('d8fCart', { n: '\u0000' }).split('\u0000');
  const spec = ((raw('d8fSpec') as [string, string][]) || []).map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('');
  const dummy = (key: string) => `<span class="dum"><b class="chip">${esc(t(key))}</b></span>`;
  return `<!doctype html><html lang="${lang}"${reserve ? ' class="rs"' : ''}><head><meta charset="utf-8">${faces.links}<style>${faces.css}
html,body{height:100%;margin:0;overflow:hidden}
body{background:#F6E9D7;color:#2B1A12;font:400 15px/1.45 ${F.t};-webkit-font-smoothing:antialiased}
.top{height:56px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;padding:0 16px;border-bottom:1.5px solid #2B1A12}
.logo{font:900 22px/1 ${F.d};letter-spacing:-.02em}
.cart{font-weight:500;font-size:14px;white-space:nowrap}
#cn{display:inline-block;width:.75em;text-align:center;font-weight:500}
.slot{position:relative}
#ship.on{height:48px;box-sizing:border-box;display:flex;align-items:center;padding:0 16px;background:#2B1A12;color:#F6E9D7;font-weight:500;font-size:13px;line-height:1.3}
#photo img{display:block;width:100%;height:auto}
.crumbs{margin:14px 16px 4px;font-size:13px;color:#7A6658}
h1{margin:0 16px 8px;font:900 40px/1 ${F.d};letter-spacing:-.02em}
.notes{margin:0 16px}
#banner.on{margin-top:12px}
.bn{display:flex;align-items:center;height:64px;box-sizing:border-box;margin:0 16px;padding:0 14px;border-radius:12px;background:#E5622D;color:#2B1A12;font-weight:500;font-size:15px;line-height:1.25;text-decoration:none}
.buy{display:flex;align-items:center;gap:14px;margin:12px 16px 0}
.price{font:900 28px/1 ${F.d};white-space:nowrap}
#add{flex:1;height:56px;margin:0;padding:0;border:0;border-radius:28px;background:#2B1A12;color:#F6E9D7;font:500 17px/1 ${F.t}}
.desc{margin:16px 16px 0}
.spec{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:12px 16px 0;font-size:14px}
.spec dt{color:#7A6658}.spec dd{margin:0}
.rs #ship{height:48px}.rs #photo{aspect-ratio:4/3;overflow:hidden}.rs #banner{height:64px;margin-top:12px}
.dum{position:absolute;inset:6px 16px;display:grid;place-items:center;border:2px solid #000;background:linear-gradient(to top right,transparent calc(50% - .75px),#000 calc(50% - .75px) calc(50% + .75px),transparent calc(50% + .75px)),linear-gradient(to bottom right,transparent calc(50% - .75px),#000 calc(50% - .75px) calc(50% + .75px),transparent calc(50% + .75px))}
#banner .dum{inset:0 16px}
.chip{position:relative;font:700 11px/1 ${F.m};letter-spacing:.06em;color:#000;background:#FBFAF6;border:1.5px solid #000;padding:4px 7px}
.ht{position:absolute;inset:0;overflow:hidden}
.ht img{display:block;width:100%;height:100%;object-fit:cover;filter:blur(2px);transform:scale(1.06);-webkit-mask:radial-gradient(circle,#000 42%,transparent 46%) 0 0/6px 6px;mask:radial-gradient(circle,#000 42%,transparent 46%) 0 0/6px 6px}
.ht .chip{position:absolute;left:12px;top:12px}
</style></head><body>
<div class="top"><span class="logo">зерно.</span><span class="cart" id="cart">${esc(cartA)}<b id="cn">0</b>${esc(cartB)}</span></div>
<div id="ship" class="slot">${reserve ? dummy('d8fDumShip') : ''}</div>
<div id="photo" class="slot">${reserve ? `<span class="ht"><img src="${C.THUMB}" alt=""><b class="chip">${esc(t('d8fDumPhoto'))}</b></span>` : ''}</div>
<div class="crumbs">${esc(t('d8fCrumbs'))}</div>
<h1>${esc(t('d8fTitle'))}</h1>
<div class="notes">${esc(t('d8fNotes'))}</div>
<div id="banner" class="slot">${reserve ? dummy('d8fDumBanner') : ''}</div>
<div class="buy"><span class="price">${esc(t('d8fPrice'))}</span><button id="add" type="button">${esc(t('d8fAdd'))}</button></div>
<p class="desc">${esc(t('d8fDesc'))}</p>
<dl class="spec">${spec}</dl>
</body></html>`;
}

export type Wave = { prep?: () => Promise<HTMLImageElement>; apply: (prep: HTMLImageElement | null) => void };

export const wavesFor = (fd: Document, t: LabDemoContext['t'], reserve: boolean, photoUrl: string): Wave[] => [
  { apply: () => { const s = fd.getElementById('ship')!; s.className = 'slot on'; s.textContent = t('d8fShip'); } },
  {
    prep: () => {
      const im = fd.createElement('img'); im.alt = t('d8fAlt');
      if (reserve) { im.width = C.PHOTO_W; im.height = C.PHOTO_H; }
      im.src = photoUrl;
      return im.decode().then(() => im, () => im);
    },
    apply: im => fd.getElementById('photo')!.replaceChildren(im!),
  },
  { apply: () => { const b = fd.getElementById('banner')!; b.className = 'slot on'; b.innerHTML = `<a class="bn" id="sub" href="#" tabindex="-1">${esc(t('d8fBanner'))}</a>`; } },
];
