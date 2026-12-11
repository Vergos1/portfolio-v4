/* Makes the media of one case from what the video generator delivered, for one language:
   node scripts/case-media.mjs --slug=vault --suffix=-en --cover=… --loop=… --video=… --shots=a.jpg,b.jpg --poster=a.jpg
   → public/img/cover-<slug><suffix>.jpg, <slug><suffix>-<n>.jpg, <slug><suffix>-film.jpg
     public/video/<slug><suffix>-card.{webm,mp4} (800×500), -film.{webm,mp4} (1080p) and -film-720.{webm,mp4}
   FFMPEG: ffmpeg binary (the one inside Remotion's compositor package does). */
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split(/=(.*)/s).slice(0, 2)));
for (const k of ['slug', 'video', 'loop', 'cover']) if (!args[k]) throw new Error(`--${k}= is required`);
const slug = `${args.slug}${args.suffix ?? ''}`;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const FF = process.env.FFMPEG ?? 'D:/Main/Coding/Projects/generator-portfolio-preview/node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe';
const PUB = join(ROOT, 'public');
const VP9 = ['-deadline', 'good', '-row-mt', '1', '-tile-columns', '2', '-threads', '8'];
const TV = ['-color_range', 'tv', '-an'];
// 16:9 → 16:10 for the screens: the whole height stays, 96 px go from each side
const CROP16x10 = { left: 96, top: 0, width: 1728, height: 1080 };

const ff = a => execFileSync(FF, ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
const out = rel => { const f = join(PUB, rel); mkdirSync(dirname(f), { recursive: true }); return f; };
const note = rel => console.log(`${rel}  ${(statSync(join(PUB, rel)).size / 1024).toFixed(0)} KB`);
const jpeg = async (img, rel) => { await img.jpeg({ quality: 92, progressive: true, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(out(rel)); note(rel); };

const cover = async () => {
  const { width, height } = await sharp(args.cover).metadata();
  if (width === 1600 && height === 1000) { copyFileSync(args.cover, out(`img/cover-${slug}.jpg`)); note(`img/cover-${slug}.jpg`); }
  else await jpeg(sharp(args.cover).resize(1600, 1000, { kernel: 'lanczos3' }), `img/cover-${slug}.jpg`);
};

const card = () => {
  const base = ['-i', args.loop, '-vf', 'scale=800:500:flags=lanczos:out_range=tv,format=yuv420p', ...TV];
  ff([...base, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '30', ...VP9, '-cpu-used', '2', out(`video/${slug}-card.webm`)]);
  ff([...base, '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '21', '-profile:v', 'high', '-movflags', '+faststart', out(`video/${slug}-card.mp4`)]);
  note(`video/${slug}-card.webm`); note(`video/${slug}-card.mp4`);
};

const film = () => {
  for (const [name, vf] of [['film', 'scale=out_range=tv,format=yuv420p'], ['film-720', 'scale=1280:720:flags=lanczos:out_range=tv,format=yuv420p']]) {
    const base = ['-i', args.video, '-vf', vf, ...TV, '-r', '30'];
    ff([...base, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '34', ...VP9, '-cpu-used', '2', '-g', '150', out(`video/${slug}-${name}.webm`)]);
    ff([...base, '-c:v', 'libx264', '-preset', 'slow', '-crf', '22', '-profile:v', 'high', '-tune', 'animation', '-movflags', '+faststart', out(`video/${slug}-${name}.mp4`)]);
    note(`video/${slug}-${name}.webm`); note(`video/${slug}-${name}.mp4`);
  }
};

const stills = async () => {
  for (const [i, file] of (args.shots ?? '').split(',').filter(Boolean).entries())
    await jpeg(sharp(file).extract(CROP16x10).resize(1600, 1000, { kernel: 'lanczos3' }), `img/${slug}-${i + 1}.jpg`);
  if (args.poster) await jpeg(sharp(args.poster).resize(1600, 900, { kernel: 'lanczos3' }), `img/${slug}-film.jpg`);
};

const what = args.what ?? 'all';
if (what === 'all' || what === 'images') { await cover(); await stills(); }
if (what === 'all' || what === 'card') card();
if (what === 'all' || what === 'film') film();
