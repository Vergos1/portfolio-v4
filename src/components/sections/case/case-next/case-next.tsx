import type { Locale } from '@/i18n/routing';
import type { Project } from '@/types';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { projectsFor } from '@/content/projects';
import { IMG_W, IMG_H } from '@/constants';
import { CoverVideo } from '@/components/ui';
import { pad } from '../case.shared';

export async function CaseNext({ locale, nx }: { locale: Locale; nx: Project }) {
  const projects = projectsFor(locale);
  const t = await getTranslations('case');
  return (
    <Link className="cnext" id="cnext" href={`/works/${nx.slug}`}>
        <div className="l"><span className="mono">{t('next')} {pad(projects.findIndex(x => x.slug === nx.slug) + 1)}/{pad(projects.length)}</span><b>{nx.title}</b><p>{nx.short}</p></div>
        <div className="r"><Image src={nx.cover} width={IMG_W} height={IMG_H} alt="" sizes="(max-width: 900px) 100vw, 60vw" />{nx.video && <CoverVideo video={nx.video} host=".cnext" />}<span className="btn go" aria-hidden="true">{t('nextGo')}</span></div>
      </Link>
  );
}
