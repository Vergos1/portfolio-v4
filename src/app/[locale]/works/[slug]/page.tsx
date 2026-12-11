import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { PERSON_ID, SITE_URL, caseTitle, pageMeta, urlFor, jsonLd } from '@/config';
import { PROJECTS, projectsFor } from '@/content/projects';
import { META_DESC_MAX } from '@/constants';
import type { ProjectType } from '@/types';
import { ZineEffects } from '@/components/layout';
import { CaseView } from '@/components/sections/case';
import '@/styles/pages/case.css';

type Props = { params: Promise<{ locale: Locale; slug: string }> };

export function generateStaticParams() {
  return PROJECTS.map(p => ({ slug: p.slug }));
}
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = projectsFor(locale).find(x => x.slug === slug);
  if (!p) return {};
  const [tc, tcase] = await Promise.all([getTranslations({ locale, namespace: 'common' }), getTranslations({ locale, namespace: 'case' })]);
  // a snippet longer than ~160 characters is cut in the search results: the tail goes only where it fits
  const full = `${p.short} ${tcase('metaTail')}`;
  return pageMeta({ locale, path: `/works/${slug}`, title: caseTitle(p.title, p.role, tc('person.name')), description: full.length <= META_DESC_MAX ? full : p.short });
}

export default async function CasePage({ params }: Props) {
  const { locale, slug } = await params;
  const projects = projectsFor(locale);
  const idx = projects.findIndex(x => x.slug === slug);
  if (idx < 0) notFound();
  const p = projects[idx], nx = projects[(idx + 1) % projects.length];
  const tc = await getTranslations('common');
  const types = tc.raw('types') as Record<ProjectType, string>;

  const ld = {
    '@context': 'https://schema.org', '@type': 'CreativeWork', name: p.title, headline: `${p.title}: ${p.role}`, description: p.short,
    inLanguage: locale, dateCreated: String(p.year), image: SITE_URL + p.cover, keywords: p.stack, genre: types[p.type],
    url: urlFor(locale, `/works/${p.slug}`),
    creator: { '@type': 'Person', '@id': PERSON_ID, name: tc('person.name') },
  };
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [[tc('navHome'), '/'], [tc('navWorks'), '/works'], [p.title, `/works/${p.slug}`]].map(([name, path], i) => ({
      '@type': 'ListItem', position: i + 1, name, item: urlFor(locale, path),
    })),
  };

  return (
    <main id="main" className="pg-case" data-press-kind="case">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(crumbs)} />
      <CaseView locale={locale} p={p} nx={nx} idx={idx} total={projects.length} />
      <ZineEffects />
    </main>
  );
}
