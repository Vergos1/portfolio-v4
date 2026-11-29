import { getTranslations } from 'next-intl/server';
import { CutTitle } from '@/components/ui';
import type { Faq } from '@/types';

export async function ContactFaq() {
  const t = await getTranslations('contact');
  const faq = t.raw('faq') as Faq[];
  return (
    <section aria-labelledby="fq-h">
        <div className="sh"><div className="no">02</div><h2 id="fq-h"><CutTitle plain={t('fqA')} cut={t('fqB')} seed={91} /></h2><p className="lead">{t('fqLead')}</p></div>
        <div className="faq">
          <p className="aside">{t('fqAside')}</p>
          <div className="list" id="faq">
            {faq.map(([q, a], i) => (
              <details key={i}>
                <summary><span className="q">{String(i + 1).padStart(2, '0')}</span><span>{q}</span><span className="pl" aria-hidden="true">+</span></summary>
                <div className="a">{a.map((p, j) => <p key={j}>{p}</p>)}</div>
              </details>
            ))}
          </div>
        </div>
      </section>
  );
}
