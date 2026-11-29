import { execFileSync } from 'node:child_process';
import { copyFileSync, readdirSync, readFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const SETS = ['glass', 'layers', 'orbit', 'deck', 'tunnel'];
const [, , what = 'all', set = 'glass'] = process.argv;
if (!SETS.includes(set)) throw new Error(`unknown set «${set}»: ${SETS.join(', ')}`);

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.env.IONOV_SRC ?? 'C:/Users/Baron/Desktop/ionov-store-video/out/ionov-store';
const FF = process.env.FFMPEG ?? 'C:/Users/Baron/Desktop/ionov-store-video/node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe';
const pick = rest => {
  const hit = readdirSync(SRC).find(n => n.endsWith(`${set}${rest}`) && /^ionov-store-(\d+-)?$/.test(n.slice(0, -`${set}${rest}`.length)));
  if (!hit) throw new Error(`missing source: ionov-store-[<n>-]${set}${rest} in ${SRC}`);
  return join(SRC, hit);
};
const pickAny = (...rests) => { for (const r of rests) { try { return pick(r); } catch { } } return pick(rests[0]); };
const RENDER = pickAny('-video.mp4', '.mp4'), COVER = pickAny('-cover-photo.jpg', '-cover.jpg'), LOOP = pickAny('-cover-animation.mp4', '-cover.mp4');
const PUB = join(ROOT, 'public'), PROTO = join(ROOT, 'design/prototype/assets');
// 16:9 → 16:10 for the screens: the promo keeps its whole height, 96 px go from each side (the browser window starts at x = 200)
const CROP16x10 = { left: 96, top: 0, width: 1728, height: 1080 };
const SHOTS = [22.5, 30.0];
const POSTER_AT = 4.93;
// VP9 "good" quality, threaded (the full film takes ~10 min on 8 threads); limited range (tv), as browsers expect
const VP9 = ['-deadline', 'good', '-row-mt', '1', '-tile-columns', '2', '-threads', '8'];
const TV = ['-color_range', 'tv', '-an'];

const ff = args => execFileSync(FF, ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
const out = rel => { const f = join(PUB, rel); mkdirSync(dirname(f), { recursive: true }); return f; };
const publish = rel => {
  const to = join(PROTO, rel); mkdirSync(dirname(to), { recursive: true }); copyFileSync(join(PUB, rel), to);
  console.log(`${rel}  ${(statSync(join(PUB, rel)).size / 1024).toFixed(0)} KB`);
};
// masters: next/image re-encodes them (AVIF/WebP), so they keep as much detail as possible (the prototype shows them as is)
const jpeg = (img, rel) => img.jpeg({ quality: 92, progressive: true, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(out(rel)).then(() => publish(rel));

function frame(t) {
  const tmp = join(ROOT, '.ionov-frame.png');
  ff(['-ss', String(t), '-i', RENDER, '-frames:v', '1', tmp]);
  const buf = readFileSync(tmp); rmSync(tmp, { force: true });
  return buf;
}

async function cover() {
  // the portfolio still is made at 1600×1000: copied as delivered, never re-encoded
  const { width, height } = await sharp(COVER).metadata();
  if (width === 1600 && height === 1000) { copyFileSync(COVER, out('img/cover-ionov.jpg')); publish('img/cover-ionov.jpg'); }
  else await jpeg(sharp(COVER).resize(1600, 1000, { kernel: 'lanczos3' }), 'img/cover-ionov.jpg');
}

function card() {
  const base = ['-i', LOOP, '-vf', 'scale=800:500:flags=lanczos:out_range=tv,format=yuv420p', ...TV];
  ff([...base, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '28', ...VP9, '-cpu-used', '2', out('video/ionov-card.webm')]);
  ff([...base, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '19', '-profile:v', 'high', '-movflags', '+faststart', out('video/ionov-card.mp4')]);
  publish('video/ionov-card.webm'); publish('video/ionov-card.mp4');
}

async function shots() {
  for (const [i, t] of SHOTS.entries()) await jpeg(sharp(frame(t)).extract(CROP16x10).resize(1600, 1000, { kernel: 'lanczos3' }), `img/ionov-${i + 1}.jpg`);
}

async function poster() {
  await jpeg(sharp(frame(POSTER_AT)).resize(1600, 900, { kernel: 'lanczos3' }), 'img/ionov-film.jpg');
}

async function film() {
  const base = ['-i', RENDER, '-vf', 'scale=out_range=tv,format=yuv420p', ...TV, '-r', '30'];
  ff([...base, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', ...VP9, '-cpu-used', '2', '-g', '150', out('video/ionov-film.webm')]);
  ff([...base, '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-profile:v', 'high', '-tune', 'animation', '-movflags', '+faststart', out('video/ionov-film.mp4')]);
  const small = ['-i', RENDER, '-vf', 'scale=1280:720:flags=lanczos:out_range=tv,format=yuv420p', ...TV, '-r', '30'];
  ff([...small, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', ...VP9, '-cpu-used', '2', '-g', '150', out('video/ionov-film-720.webm')]);
  ff([...small, '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-profile:v', 'high', '-tune', 'animation', '-movflags', '+faststart', out('video/ionov-film-720.mp4')]);
  publish('video/ionov-film.webm'); publish('video/ionov-film.mp4'); publish('video/ionov-film-720.webm'); publish('video/ionov-film-720.mp4');
  await poster();
}

if (what === 'cover' || what === 'all') await cover();
if (what === 'card' || what === 'all') card();
if (what === 'shots' || what === 'all') await shots();
if (what === 'poster') await poster();
if (what === 'film' || what === 'all') await film();
