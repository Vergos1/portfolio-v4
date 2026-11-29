import { chromium } from 'playwright';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = pathToFileURL(path.join(root, 'design/source-assets/icon/icon.html')).href;
{
  const b = await chromium.launch({ channel: 'chrome' }); // the installed Chrome, like the e2e config
  const shot = async s => {
    const p = await b.newPage({ viewport: { width: s, height: s } });
    await p.goto(`${src}?s=${s}`); await p.evaluate(() => document.fonts.ready);
    const png = await p.locator('#i').screenshot({ omitBackground: true }); await p.close();
    return sharp(png).ensureAlpha().png().toBuffer(); // RGBA: Next.js reads the PNGs inside favicon.ico only in RGBA
  };
  const out = path.join(root, 'src/app');
  fs.writeFileSync(path.join(out, 'icon.png'), await shot(192));
  fs.writeFileSync(path.join(out, 'apple-icon.png'), await shot(180));
  const pngs = [await shot(48), await shot(32)], sizes = [48, 32];
  const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const dir = pngs.map((png, i) => { const e = Buffer.alloc(16); e[0] = sizes[i]; e[1] = sizes[i]; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6); e.writeUInt32LE(png.length, 8); e.writeUInt32LE(offset, 12); offset += png.length; return e; });
  fs.writeFileSync(path.join(out, 'favicon.ico'), Buffer.concat([head, ...dir, ...pngs]));
  await b.close();
  console.log('icons written');
}
