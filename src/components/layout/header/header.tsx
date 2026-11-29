'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import NextLink from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { getPathname, Link, usePathname } from '@/i18n/navigation';
import { getLenis, finePointer, prefersReduced, catRain, isCvPage, isActive, toast, pressGo } from '@/lib';
import { CV_ROUTE, NAV, TIME_ZONE } from '@/config';
import { HEADER_ID, LOGO_CLICKS, MEME, MENU_ID } from '@/constants';
import { useMenu } from '@/hooks';
import { ThemeSwitch } from '../theme-switch';
import { MenuButton } from '../menu-button';
import { SiteMenu } from '../site-menu';

function Clock() {
  const t = useTranslations('common');
  const locale = useLocale();
  const [now, setNow] = useState<string>('--:--');
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat(t('locale'), { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });
    const tick = () => setNow(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 20000);
    return () => clearInterval(id);
  }, [t, locale]);
  return <span id="clock">{t('clock')} {now}</span>;
}

const POINTER_QUERY = '(hover: hover) and (pointer: fine)';
const subscribePointer = (cb: () => void) => { const m = matchMedia(POINTER_QUERY); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); };
const useTouch = () => useSyncExternalStore(subscribePointer, () => !finePointer(), () => false);

export function Header() {
  const t = useTranslations('common');
  const locale = useLocale();
  const pathname = usePathname();
  const touch = useTouch();
  const clicks = useRef<number[]>([]), taps = useRef(0), tapT = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const button = useRef<HTMLButtonElement>(null), top = useRef<HTMLElement>(null), sheet = useRef<HTMLDivElement>(null), prefs = useRef<HTMLDivElement>(null);
  const { open, instant, toggle } = useMenu(pathname, { button, header: top, sheet });

  const onLogo = (e: React.MouseEvent) => {
    const home = pathname === '/', cv = isCvPage();
    const goHome = () => {
      if (home) { const l = getLenis(); if (l) l.scrollTo(0); else scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' }); }
      else pressGo('/');
    };
    if (!finePointer() && !cv) {
      e.preventDefault(); taps.current++; clearTimeout(tapT.current);
      if (taps.current >= 3) { taps.current = 0; catRain({ eggToast: t('eggToast'), eggReduce: t('eggReduce') }); return; }
      tapT.current = setTimeout(() => { taps.current = 0; goHome(); }, 380);
      return;
    }
    if (!home) return;
    e.preventDefault(); goHome();
    const now = Date.now(); clicks.current = clicks.current.filter(c => now - c < LOGO_CLICKS.windowMs); clicks.current.push(now);
    if (clicks.current.length >= LOGO_CLICKS.count) { clicks.current = []; toast({ img: MEME.logoCalm, text: t('logoCalm') }); }
  };

  return (
    <>
      <a className="skip" href="#main">{t('skip')}</a>
      <header className="top" id={HEADER_ID} ref={top}>
        <Link className="logo" href="/" onClick={onLogo} data-press={touch && pathname !== CV_ROUTE ? 'defer' : undefined}><span>{t('logo')}</span> <i>{t('logoZ')}</i></Link>
        <div className="issue mono"><Clock /><span className="free opt">{t('free')}</span></div>
        {/* this page in each language, straight at its own address (next-intl's <Link locale> would force /uk/…, which
            the proxy only redirects back), not prefetched: one of them is this very page, the other rarely wanted */}
        <div className="prefs" ref={prefs}>
          <div className="lang" role="group" aria-label={t('langLabel')}>
            <NextLink href={getPathname({ locale: 'uk', href: pathname })} lang="uk" hrefLang="uk" aria-current={String(locale === 'uk') as 'true' | 'false'} scroll={false} prefetch={false}>УКР</NextLink>
            <NextLink href={getPathname({ locale: 'en', href: pathname })} lang="en" hrefLang="en" aria-current={String(locale === 'en') as 'true' | 'false'} scroll={false} prefetch={false}>ENG</NextLink>
          </div>
          <ThemeSwitch />
        </div>
        <nav aria-label={t('navLabel')}>
          {NAV.map(([href, key, cls]) => (
            <Link key={href} className={cls || undefined} href={href} aria-current={isActive(pathname, href) ? 'page' : undefined}>{t(key)}</Link>
          ))}
          <MenuButton ref={button} open={open} controls={MENU_ID} label={t('menu')} onClick={toggle} />
        </nav>
      </header>
      <SiteMenu ref={sheet} open={open} instant={instant} header={top} strip={prefs} />
    </>
  );
}
