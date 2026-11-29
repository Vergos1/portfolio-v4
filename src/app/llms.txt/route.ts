import { getTranslations } from 'next-intl/server';
import { CONTACTS, SITE_NAME, STATIC_PATHS, urlFor } from '@/config';
import { projectsFor } from '@/content/projects';

export const dynamic = 'force-static';

const PRICE_TAGS = 5;

export async function GET() {
  const [common, home] = await Promise.all([
    getTranslations({ locale: 'en', namespace: 'common' }),
    getTranslations({ locale: 'en', namespace: 'home' }),
  ]);
  const page = async (path: string) => {
    const ns = path === '/' ? 'home' : path.slice(1);
    const t = await getTranslations({ locale: 'en', namespace: ns });
    return `- [${t('title')}](${urlFor('en', path)}): ${t('desc')} Ukrainian: ${urlFor('uk', path)}`;
  };
  const prices = Array.from({ length: PRICE_TAGS }, (_, i) => `- ${home(`t${i + 1}`)}: ${home(`t${i + 1}p`)}. ${home(`t${i + 1}t`)}`);
  const cases = projectsFor('en').map(p => `- [${p.title}](${urlFor('en', `/works/${p.slug}`)}) (${p.year}): ${p.short}`);

  const body = [
    `# ${SITE_NAME.en}`,
    '',
    `> ${home('desc')}`,
    '',
    `${common('person.name')}, ${common('person.jobTitle')} in ${common('person.city')}, Ukraine. Freelance, prices in USD; under a contract, via Upwork or directly. The site is in Ukrainian (default, at the root) and English (under /en).`,
    '',
    '## Pages',
    ...(await Promise.all(STATIC_PATHS.map(page))),
    '',
    '## Starting prices',
    ...prices,
    home('terms'),
    '',
    '## Case studies',
    ...cases,
    '',
    '## Contact',
    ...CONTACTS.map(c => `- ${c.label}: ${c.href}`),
    '',
  ].join('\n');

  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
