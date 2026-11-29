import type { Metadata } from 'next';
import { getImageProps } from 'next/image';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { ClientMessages } from '@/i18n/client-messages';
import { pageMeta } from '@/config';
import { IMG_H, IMG_W, LAB_TEX } from '@/constants';
import { projectsFor } from '@/content/projects';
import { ZineEffects } from '@/components/layout';
import { LabDemos, LabDemoGrid, LabHead, LabNerd, LabOutro, LabSpeedDemos } from '@/components/sections/lab';
import '@/styles/pages/lab.css';

type Props = { params: Promise<{ locale: Locale }> };

const texture = (src: string, width: number) => getImageProps({ src, width, height: Math.round((width * IMG_H) / IMG_W), alt: '' }).props.src;
const HALFTONE_PIC = '/img/cover-orthogon.jpg';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'lab' });
  return pageMeta({ locale, path: '/lab', title: t('title'), description: t('desc') });
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  const t = await getTranslations('lab');
  const P = projectsFor(locale);
  const zerno = P.find(p => p.slug === 'zerno')?.cover ?? P[0].cover;

  return (
    <main id="main" className="p-lab" data-press-kind="page">
      <LabHead />

      <LabDemoGrid locale={locale} />

      <LabNerd />

      <LabOutro />

      <LabDemos
        words={t.raw('d2words') as string[]}
        pics={P.map(p => texture(p.cover, LAB_TEX.webgl))}
        startPic={texture(zerno, LAB_TEX.webgl)}
        halftone={texture(HALFTONE_PIC, LAB_TEX.halftone)}
        texts={{ paused: t('paused'), d1h2t: t('d1h2t'), d7nogl: t('d7nogl') }}
        locale={locale}
      />
      <ClientMessages namespaces={['lab']}><LabSpeedDemos locale={locale} /></ClientMessages>
      <ZineEffects />
    </main>
  );
}
