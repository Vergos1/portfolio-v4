#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.join(ROOT, 'src/config/site.ts');
const TARGET = path.join(ROOT, 'src/content/speed.ts');

const siteUrl = process.env.SPEED_URL || /export const SITE_URL = '([^']+)'/.exec(fs.readFileSync(SITE, 'utf8'))?.[1];
if (!siteUrl) throw new Error(`SITE_URL not found in ${SITE}`);

const api = new URL('https://www.googleapis.com/pagespeedonline/v5/runPagespeed');
api.searchParams.set('url', siteUrl);
api.searchParams.set('strategy', 'mobile');
api.searchParams.set('category', 'performance');
if (process.env.PSI_API_KEY) api.searchParams.set('key', process.env.PSI_API_KEY);

console.log(`PageSpeed Insights, mobile: ${siteUrl}`);
const res = await fetch(api);
const body = await res.json();
if (!res.ok) {
  console.error(`PageSpeed Insights answered ${res.status}: ${body?.error?.message ?? 'no message'}`);
  process.exit(1);
}
const lh = body.lighthouseResult;
const score = Math.round((lh?.categories?.performance?.score ?? NaN) * 100);
const lcp = Math.round((lh?.audits?.['largest-contentful-paint']?.numericValue ?? NaN) / 100) / 10;
if (!Number.isFinite(score) || !Number.isFinite(lcp)) {
  console.error('No performance score or LCP in the answer: the file is left as it was.');
  process.exit(1);
}
const measured = new Date().toISOString().slice(0, 10);
const url = `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(siteUrl)}&form_factor=mobile`;

const file = fs.readFileSync(TARGET, 'utf8');
const data = `export const SPEED: SpeedReport = {
  score: ${score},
  lcp: ${lcp},
  measured: '${measured}',
  source: 'psi',
  url: '${url}',
};
`;
const next = file.replace(/export const SPEED: SpeedReport = \{[\s\S]*?\};\n/, data);
if (next === file && !file.includes(data)) throw new Error(`the SPEED object was not found in ${TARGET}`);
fs.writeFileSync(TARGET, next);
console.log(`Lighthouse ${score}, LCP ${lcp} s (${measured}) -> src/content/speed.ts${score < 90 ? ' (below 90: the stamp stays hidden)' : ''}`);
