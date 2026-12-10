'use client';
import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { CatsToggle } from '@/components/cats';
import { CookiesButton } from '../consent';
import { CONTACTS, NAV } from '@/config';
import { HEADER_ID } from '@/constants';
import { FooterMotion } from './footer.motion.lazy';

export function Footer({ stamp }: { stamp?: ReactNode }) {
  const t = useTranslations('common');
  const name = t('fname');

  return (
    <footer>
      <FooterMotion name={name} />
      <div className="big">
        <span className="sr">{t('fnameLabel')}</span>
        <b>{[...name].map((ch, i) => <span key={i} aria-hidden="true">{ch}</span>)}</b>
      </div>
      <div className="cols">
        <nav className="nav" aria-labelledby="foot-nav">
          <b id="foot-nav">{t('footNav')}</b>
          {NAV.map(([href, key]) => <Link key={href} href={href}>{t(key)}</Link>)}
          <Link href="/privacy">{t('navPrivacy')}</Link>
          {/* deliberately broken: a prefetch would only fetch the 404 (and log it) on every page */}
          <Link href="/oops" prefetch={false}>{t('nav404')}</Link>
        </nav>
        <div className="ct">
          <b>{t('footContact')}</b>
          {CONTACTS.map(c => <a key={c.id} href={c.href}>{c.value}</a>)}
        </div>
        <div className="a" dangerouslySetInnerHTML={{ __html: t.raw('footA') as string }} />
        <div className="c"><CatsToggle /><CookiesButton /><a href={`#${HEADER_ID}`}>{t('up')}</a></div>
        <div className="b">{stamp}{t('footB')}</div>
      </div>
    </footer>
  );
}
