/* E2E ONLY: the case-page templates (src/content/case-fixtures.ts), one real case with 0…6 pictures and short or long
   text, drawn by the same CaseView as /works/[slug]. It answers only when the server runs with CASE_FIXTURES=1, which
   only the Playwright web server sets (playwright.config.ts); anywhere else every address here is a 404. It is rendered
   per request (connection), never prerendered, is not in the sitemap and is never indexed. */
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import type { Locale } from '@/i18n/routing';
import { CASE_FIXTURES_ENV } from '@/constants';
import { caseFixture } from '@/content/case-fixtures';
import { ZineEffects } from '@/components/layout';
import { CaseView } from '@/components/sections/case';
import '@/styles/pages/case.css';

type Props = { params: Promise<{ locale: Locale; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  return { title: `${caseFixture(locale, id)?.p.title ?? 'Case'} — template ${id}`, robots: { index: false, follow: false } };
}

export default async function CaseFixturePage({ params }: Props) {
  await connection();
  if (process.env[CASE_FIXTURES_ENV] !== '1') notFound();
  const { locale, id } = await params;
  const f = caseFixture(locale, id);
  if (!f) notFound();
  return (
    <main id="main" className="pg-case" data-press-kind="case">
      <CaseView locale={locale} p={f.p} nx={f.nx} idx={f.idx} total={f.total} />
      <ZineEffects />
    </main>
  );
}
