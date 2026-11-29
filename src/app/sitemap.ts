import type { MetadataRoute } from 'next';
import { routing } from '@/i18n/routing';
import { STATIC_PATHS, urlFor } from '@/config';
import { PROJECTS } from '@/content/projects';

const PATHS = [...STATIC_PATHS, ...PROJECTS.map(p => `/works/${p.slug}`)];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.flatMap(path => routing.locales.map(locale => ({
    url: urlFor(locale, path),
    changeFrequency: 'monthly' as const,
    priority: path === '/' ? 1 : path.startsWith('/works/') ? 0.7 : 0.8,
    // the same set as each page's <head>: uk, en and x-default on Ukrainian (Google wants every source to agree)
    alternates: { languages: { uk: urlFor('uk', path), en: urlFor('en', path), 'x-default': urlFor('uk', path) } },
  })));
}
