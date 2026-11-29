import type { Project } from '@/types';
import { getTranslations } from 'next-intl/server';

export async function CaseQuote({ p }: { p: Project }) {
  const t = await getTranslations('case');
  return (
    <>{p.quote && (
        <section className="cq" id="cquote" aria-label={t('quoteLabel')}>
          <span className="mk" aria-hidden="true">«</span>
          <blockquote><p>{p.quote.text}</p><cite>{p.quote.who}</cite></blockquote>
        </section>
      )}</>
  );
}
