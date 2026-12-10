'use client';
import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { consentChoice, saveConsent, startAnalytics, stopAnalytics, track } from '@/lib';
import { CONSENT_ASK_EVENT, COPY_CHANNELS, GA_TEST_KEY } from '@/constants';
import { CV_ROUTE } from '@/config';

const channelOf = (href: string) =>
  href.startsWith('mailto:') ? 'email' : /^https:\/\/t\.me\//.test(href) ? 'telegram' : /djinni\.co/.test(href) ? 'djinni' : /github\.com/.test(href) ? 'github' : null;

const idFrom = (gaId: string) => {
  if (gaId || location.hostname !== 'localhost') return gaId;
  try { return sessionStorage.getItem(GA_TEST_KEY) ?? ''; } catch { return ''; }
};

/** The consent slip and the events of Google Analytics. Without an id (any build but production) it does nothing. */
export function Consent({ gaId }: { gaId: string }) {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();
  const [id, setId] = useState('');
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const found = idFrom(gaId);
    if (!found) return;
    // read after hydration: neither the id of a test run nor the stored choice is known on the server
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setId(found);
    document.documentElement.dataset.ga = '';
    const choice = consentChoice();
    if (choice === 'yes') startAnalytics(found); else if (!choice) setAsking(true);
    const ask = () => setAsking(true);
    document.addEventListener(CONSENT_ASK_EVENT, ask);
    return () => document.removeEventListener(CONSENT_ASK_EVENT, ask);
  }, [gaId]);

  useEffect(() => {
    if (!id) return;
    const onClick = (e: MouseEvent) => {
      const el = e.target as Element;
      const link = el.closest('a[href]');
      const copy = el.closest<HTMLElement>('[data-copy]');
      const lang = el.closest('.lang a[lang]');
      const theme = el.closest<HTMLButtonElement>('.theme button');
      const channel = link && channelOf(link.getAttribute('href') ?? '');
      if (channel) track('contact_click', { channel, place: pathname });
      if (copy) track('contact_copy', { channel: COPY_CHANNELS[copy.dataset.copy ?? ''] ?? 'other', place: pathname });
      if (lang) track('language_change', { to: lang.getAttribute('lang') ?? '' });
      if (theme) track('theme_change', { to: theme.value });
      if (el.closest('[data-track="cv_print"]')) track('cv_print', { language: locale });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [id, pathname, locale]);

  useEffect(() => {
    const slug = /^\/works\/([^/]+)$/.exec(pathname)?.[1];
    if (id && slug) track('case_open', { case_slug: slug, language: locale });
  }, [id, pathname, locale]);

  const answer = useCallback((value: 'yes' | 'no') => {
    saveConsent(value);
    setAsking(false);
    if (value === 'yes') startAnalytics(id); else stopAnalytics(id);
  }, [id]);

  // the CV stays calm: nothing is asked there
  if (!asking || pathname === CV_ROUTE) return null;
  return (
    <aside className="consent" aria-labelledby="consent-t">
      <span className="tape" aria-hidden="true" />
      <h2 id="consent-t">{t('consentTitle')}</h2>
      <p>{t('consentText')} <Link href="/privacy">{t('consentMore')}</Link></p>
      <div className="row">
        <button type="button" className="btn" onClick={() => answer('yes')}>{t('consentYes')}</button>
        <button type="button" className="btn p" onClick={() => answer('no')}>{t('consentNo')}</button>
      </div>
    </aside>
  );
}

/** The footer's way back to the question; shown only where there is analytics to ask about (html[data-ga]). */
export function CookiesButton() {
  const t = useTranslations('common');
  return <button type="button" className="cookie-btn" onClick={() => document.dispatchEvent(new CustomEvent(CONSENT_ASK_EVENT))}>{t('cookies')}</button>;
}
