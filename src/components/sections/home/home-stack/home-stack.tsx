import { getTranslations } from 'next-intl/server';
import { CutTitle, PhysicsStack } from '@/components/ui';
import type { Chip } from '@/types';

export async function HomeStack() {
  const t = await getTranslations('home');
  const chips: Chip[] = [
    { label: 'React', years: t('y3'), tone: 'o' }, { label: 'Next.js', years: t('y3'), tone: 'o' }, { label: 'TypeScript', years: t('y3'), tone: 'o' },
    { label: 'Shopify Hydrogen', years: t('y1'), tone: 'o' }, { label: 'Shopify Liquid', years: t('y1') }, { label: 'TanStack Query', years: t('y3'), tone: 'o' },
    { label: 'Redux Toolkit', years: t('y3'), tone: 'o' }, { label: 'Zustand', years: t('y2'), tone: 'o' }, { label: 'Tailwind CSS', years: t('y3'), tone: 'o' },
    { label: 'GSAP', years: t('y2') }, { label: 'Three.js', years: t('y1') }, { label: 'Node.js', years: t('y2') }, { label: 'NestJS', years: t('y1') },
    { label: 'PostgreSQL', years: t('y2') }, { label: 'Prisma', years: t('y1') }, { label: 'Docker', years: t('y1') },
    { label: 'Jest', tone: 'l' }, { label: 'Storybook', tone: 'l' }, { label: t('fast'), tone: 'l' },
  ];
  return (
    <section className="stack" id="stack" aria-labelledby="st-h">
        <div className="sh"><div className="no">02</div><h2 id="st-h"><CutTitle plain={t('stA')} cut={t('stB')} seed={33} /></h2><p className="lead">{t('stLead')}</p></div>
        <PhysicsStack chips={chips} listLabel={t('stList')} hint={t('grab')} />
        <div className="legend">
          <p>{t('stP')}</p>
          <ul aria-label={t('legLabel')}>
            <li><i style={{ background: '#D24715' }} /><span>{t('leg1')}</span></li>
            <li><i style={{ background: 'var(--scrap-dark)' }} /><span>{t('leg2')}</span></li>
            <li><i style={{ background: '#C6EF2A' }} /><span>{t('leg3')}</span></li>
          </ul>
        </div>
      </section>
  );
}
