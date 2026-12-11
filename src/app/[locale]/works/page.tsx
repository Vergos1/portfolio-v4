import type { Metadata } from 'next';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { PERSON_ID, WEBSITE_ID, jsonLd, pageMeta, urlFor } from '@/config';
import { projectsFor } from '@/content/projects';
import type { ProjectType } from '@/types';
import { ZineEffects } from '@/components/layout';
import { WorksWall, WorksCta, WorksHead, WorksOutro } from '@/components/sections/works';
import '@/styles/pages/works.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'works' });
  return pageMeta({ locale, path: '/works', title: t('title'), description: t('desc') });
}

export default async function WorksPage({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations('works');
  const tc = await getTranslations('common');
  const types = tc.raw('types') as Record<ProjectType, string>;
  const projects = projectsFor(locale);
  const collection = {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: t('title'), description: t('desc'), inLanguage: locale,
    url: urlFor(locale, '/works'), isPartOf: { '@id': WEBSITE_ID }, author: { '@id': PERSON_ID },
    mainEntity: {
      '@type': 'ItemList', numberOfItems: projects.length,
      itemListElement: projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: urlFor(locale, `/works/${p.slug}`) })),
    },
  };

  return (
    <main id="main" className="pg-works" data-press-kind="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(collection)} />
      <WorksHead />

      <WorksWall projects={projects} t={{
        cntForms: t.raw('cntForms') as Record<string, string>, fLabel: t('fLabel'), wallLabel: t('wallLabel'), peek: t('peek'), ndaMark: t('ndaMark'),
        filters: { all: t('fAll'), shop: t('fshop'), cabinet: t('fcabinet'), site: t('fsite'), motion: t('fmotion'), bot: t('fbot'), app: t('fapp') },
        types,
      }} />

      <WorksOutro />
      <WorksCta />
      <ZineEffects />
    </main>
  );
}
