import type { Metadata } from 'next';
import { getTranslations} from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { pageMeta, jsonLd, personLd, profilePageLd } from '@/config';
import { NoCats } from '@/components/cats';
import { ZineEffects } from '@/components/layout';
import { CvMotion, CvAbout, CvEducation, CvEnd, CvExperience, CvHead, CvLanguages, CvProjects, CvSkills, CvTop } from '@/components/sections/cv';
import '@/styles/pages/cv.css';

type Props = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'cv' });
  return pageMeta({ locale, path: '/cv', title: t('title'), description: t('desc') });
}

export default async function Page({ params }: Props) {
  const { locale } = await params;
  const tc = await getTranslations('common');

  const person = profilePageLd(locale, '/cv', personLd(locale, { name: tc('person.name'), jobTitle: tc('person.jobTitle'), city: tc('person.city') }, {
    knowsAbout: ['TypeScript', 'JavaScript', 'React', 'Next.js', 'Shopify Hydrogen', 'Shopify Liquid', 'TanStack Query', 'Redux Toolkit', 'Zustand', 'Tailwind CSS', 'GSAP', 'Three.js', 'Node.js', 'NestJS', 'PostgreSQL', 'Prisma', 'Docker', 'Jest', 'Storybook', 'Core Web Vitals', 'SEO', 'Accessibility'],
    alumniOf: { '@type': 'EducationalOrganization', name: locale === 'en' ? 'Vocational College of Digital Technologies and Entrepreneurship' : 'Фаховий коледж цифрових технологій та підприємництва' },
    hasOccupation: {
      '@type': 'Occupation', name: 'Software Engineer', occupationLocation: { '@type': 'City', name: 'Vinnytsia' },
      skills: 'React, Next.js, Shopify Hydrogen, TypeScript, TanStack Query, Redux Toolkit, Tailwind CSS, GSAP, Three.js, Node.js, NestJS, PostgreSQL, web performance, SEO',
      experienceRequirements: '4 years of commercial software development, frontend-focused',
    },
  }));

  return (
    <main id="main" className="p-cv" data-press-kind="page">
      <NoCats />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(person)} />

      <CvHead />

      <CvTop />

      <CvAbout />

      <CvSkills />

      <CvExperience />

      <CvProjects locale={locale} />

      <CvEducation />

      <CvLanguages />

      <CvEnd />

      <CvMotion />
      <ZineEffects />
    </main>
  );
}
