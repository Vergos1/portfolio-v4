import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ReactElement } from 'react';
import { ImageResponse } from 'next/og';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { routing, type Locale } from '@/i18n/routing';
import { OG_FONTS, OG_SIZE, OG_TYPE } from '@/constants';
import { urlFor } from '@/config';
import type { Project } from '@/types';
import { OgCase, OgPage, type OgMark } from '../og-card';

let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 700 | 900; style: 'normal' }[]> | undefined;
const loadFonts = () => (fonts ??= Promise.all(OG_FONTS.map(async f => ({
  name: f.name, weight: f.weight, style: 'normal' as const, data: await readFile(join(process.cwd(), f.file)),
}))));

const render = async (node: ReactElement) => new ImageResponse(node, { ...OG_SIZE, fonts: await loadFonts() });

async function markOf(locale: Locale, path: string): Promise<OgMark> {
  const t = await getTranslations({ locale, namespace: 'common' });
  return { host: urlFor(locale, path).replace(/^https?:\/\//, '').replace(/\/$/, ''), logo: t('logo'), logoZ: t('logoZ') };
}

export const ogEntry = (alt: string) => [{ id: 'og', alt, size: OG_SIZE, contentType: OG_TYPE }];

/**
 * Alt text of a page preview: «<page heading>. <person>, <role>». Next.js also calls generateImageMetadata only to list
 * the image ids, without the locale; then the alt is not needed (and no locale means no messages to read).
 */
export async function ogPageAlt(locale: Locale | undefined, namespace: string) {
  if (!locale || !hasLocale(routing.locales, locale)) return '';
  const [t, to] = await Promise.all([getTranslations({ locale, namespace }), getTranslations({ locale, namespace: 'og' })]);
  return namespace === 'home' ? t('h1Label') : to('altPage', { title: to(`heads.${namespace}`) });
}

/**
 * The preview routes are outside the proxy (src/proxy.ts), so the [locale] segment can be any text: a language the site
 * does not have is a 404 (it would otherwise reach getTranslations and fail with a 500).
 */
function knownLocale(locale: string): asserts locale is Locale {
  if (!hasLocale(routing.locales, locale)) notFound();
}

export async function ogPage(locale: Locale, namespace: string, path: string) {
  knownLocale(locale);
  const [tc, to, th] = await Promise.all([
    getTranslations({ locale, namespace: 'common' }), getTranslations({ locale, namespace: 'og' }),
    getTranslations({ locale, namespace: 'home' }),
  ]);
  const home = path === '/';
  return render(<OgPage
    mark={await markOf(locale, path)}
    lead={home ? th('h1a') : tc('person.name')}
    title={home ? th('h1b') : to(`heads.${namespace}`)}
    stamp={th('fast')} stampLow={!home} metaLine={to('meta')}
  />);
}

export async function ogCase(locale: Locale, p: Project) {
  knownLocale(locale);
  const [tc, to] = await Promise.all([getTranslations({ locale, namespace: 'common' }), getTranslations({ locale, namespace: 'og' })]);
  const file = await readFile(join(process.cwd(), 'public', p.cover));
  const mime = p.cover.endsWith('.png') ? 'image/png' : p.cover.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
  const kind = p.client.split(',')[0].trim();
  return render(<OgCase
    mark={await markOf(locale, `/works/${p.slug}`)}
    cover={`data:${mime};base64,${file.toString('base64')}`}
    caption={`${p.title}, ${kind.charAt(0).toLowerCase()}${kind.slice(1)}`}
    title={p.title}
    kicker={`${to('case')} / ${p.year} / ${tc(`types.${p.type}`)}`}
    result={p.result}
  />);
}

export async function ogCaseAlt(locale: Locale, p: Project) {
  const to = await getTranslations({ locale, namespace: 'og' });
  return to('altCase', { title: p.title, result: p.result ? `${p.result.big} ${p.result.label}` : p.short });
}
