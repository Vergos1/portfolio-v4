import type { Metadata } from 'next';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { pageMeta } from '@/config';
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

  return (
    <main id="main" className="pg-works" data-press-kind="page">
      <WorksHead />

      <WorksWall projects={projectsFor(locale)} t={{
        cntForms: t.raw('cntForms') as Record<string, string>, fLabel: t('fLabel'), wallLabel: t('wallLabel'), peek: t('peek'), ndaMark: t('ndaMark'),
        filters: { all: t('fAll'), shop: t('fshop'), cabinet: t('fcabinet'), site: t('fsite'), motion: t('fmotion'), bot: t('fbot') },
        types,
      }} />

      <WorksOutro />
      <WorksCta />
      <ZineEffects />
    </main>
  );
}
