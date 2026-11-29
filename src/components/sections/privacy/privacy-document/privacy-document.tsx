import { getTranslations } from 'next-intl/server';
import { CONTACT_EMAIL } from '@/config';
import { CREDITS } from '@/content/privacy-credits';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const creditsHtml = CREDITS.map(c => `<li><a href="${esc(c.source)}" rel="noopener" target="_blank">${esc(c.title)}</a>${c.author ? ', ' + esc(c.author) : ''}<span>${esc(c.license)}</span></li>`).join('');

export async function PrivacyDocument() {
  const t = await getTranslations('privacy');
  const tldr = t.raw('tldr') as string[];
  const sections = (t.raw('sections') as [string, string][]).map(([h, body]) => [
    h,
    body.replace('<ul class="credits" id="credits"></ul>', `<ul class="credits" id="credits">${creditsHtml}</ul>`)
      .replace(/href="#" data-mail/g, `href="mailto:${esc(CONTACT_EMAIL)}" data-mail`).replaceAll('{email}', esc(CONTACT_EMAIL)),
  ]);
  const num = (i: number) => String(i + 1).padStart(2, '0');
  return (
    <div className="doc">
        <nav className="toc" aria-label={t('tocL')}>
          <div className="in"><b>{t('tocL')}</b>
            <ol id="toc">{sections.map(([h], i) => <li key={i}><a href={`#s${i + 1}`}><span>{num(i)}</span>{h}</a></li>)}</ol>
          </div>
        </nav>
        <div className="body">
          <p className="updated">{t('updated')}</p>
          <div className="tldr"><b>{t('tldrL')}</b><ul id="tldr">{tldr.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
          <article className="prose" id="doc">
            {sections.map(([h, body], i) => (
              <section id={`s${i + 1}`} key={i} dangerouslySetInnerHTML={{ __html: `<h2><i>${num(i)}</i><span class="sr"> </span>${esc(h)}</h2>${body}` }} />
            ))}
          </article>
        </div>
      </div>
  );
}
