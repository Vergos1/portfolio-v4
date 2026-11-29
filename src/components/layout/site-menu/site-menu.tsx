'use client';
import { useEffect, useRef, type RefObject } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import type { gsap } from 'gsap';
import { prefersReduced, holdPage, isActive, loadGsap } from '@/lib';
import { NAV } from '@/config';
import { MENU_ID, MENU_MOTION as M, ZINE_EASE_NAME } from '@/constants';
import { Cut } from '@/components/ui';

function place(sheet: HTMLElement, header: HTMLElement) {
  const st = sheet.style;
  st.setProperty('--menu-top', `${header.getBoundingClientRect().bottom}px`);
  st.setProperty('--menu-l', '0px');
  st.setProperty('--menu-r', '0px');
  sheet.hidden = false;
  const fr = (header.parentElement ?? header).getBoundingClientRect(), sr = sheet.getBoundingClientRect();
  st.setProperty('--menu-l', `${fr.left - sr.left}px`);
  st.setProperty('--menu-r', `${sr.right - fr.right}px`);
}

export function SiteMenu({ ref, open, instant, header, strip }: {
  ref: RefObject<HTMLDivElement | null>; open: boolean; instant: boolean;
  header: RefObject<HTMLElement | null>; strip: RefObject<HTMLElement | null>;
}) {
  const t = useTranslations('common');
  const pathname = usePathname();
  const tl = useRef<gsap.core.Timeline | null>(null);
  const held = useRef(false);

  useEffect(() => {
    let live = true;
    const sheet = ref.current, top = header.current, cell = strip.current;
    if (!sheet || !top) return;
    const rows = () => [...sheet.querySelectorAll<HTMLElement>('.menu-links a > span')];
    const note = sheet.querySelector<HTMLElement>('.menu-note');
    const onSheet = () => !!cell && getComputedStyle(cell).position === 'absolute';
    const reduce = prefersReduced();
    // the stylesheet takes the transforms back (the hover lean of a word, the note's tilt): GSAP leaves them inline
    const handBack = (g: typeof gsap) => g.set([sheet, cell, note, ...rows()].filter(Boolean), { clearProps: 'transform,opacity' });
    if (open) {
      const leaving = tl.current;
      held.current = true; holdPage(true);
      place(sheet, top);
      (onSheet() ? cell!.querySelector<HTMLElement>('a, button') : sheet.querySelector('a'))?.focus({ preventScroll: true });
      if (reduce) { leaving?.kill(); tl.current = null; return; }
      void loadGsap().then(({ gsap }) => {
      if (!live) return;
      const from = leaving ? Number(gsap.getProperty(sheet, 'yPercent')) : -100;
      tl.current?.kill(); tl.current = null;
      const t1 = tl.current = gsap.timeline({ onComplete: () => { tl.current = null; handBack(gsap); } })
        .fromTo(sheet, { yPercent: from }, { yPercent: 0, duration: M.in, ease: ZINE_EASE_NAME })
        .fromTo(rows(), { yPercent: 70, opacity: 0 }, { yPercent: 0, opacity: 1, duration: M.row, ease: 'power3.out', stagger: M.stagger }, M.rowsAt)
        .fromTo(note, { opacity: 0, scale: 1.4 }, { opacity: 1, scale: 1, duration: M.note, ease: 'back.out(2)' }, M.noteAt);
      if (onSheet()) t1.fromTo(cell, { opacity: 0 }, { opacity: 1, duration: M.fade, ease: 'none' }, M.stripAt);
      }, () => {});
      return () => { live = false; };
    }
    if (sheet.hidden) return;
    const done = () => {
      tl.current = null; sheet.hidden = true; held.current = false; holdPage(false);
      for (const el of [sheet, cell, note, ...rows()]) { el?.style.removeProperty('transform'); el?.style.removeProperty('opacity'); el?.style.removeProperty('translate'); el?.style.removeProperty('rotate'); el?.style.removeProperty('scale'); }
    };
    tl.current?.kill(); tl.current = null;
    if (instant || reduce) { done(); return; }
    void loadGsap().then(({ gsap }) => {
      if (!live) return;
      const t2 = tl.current = gsap.timeline({ onComplete: done }).to(sheet, { yPercent: -100, duration: M.out, ease: 'power2.in' });
      if (onSheet()) t2.to(cell, { opacity: 0, duration: M.fade, ease: 'none' }, 0);
    }, done);
    return () => { live = false; };
  }, [open, instant, ref, header, strip]);

  useEffect(() => () => { tl.current?.kill(); }, []);

  useEffect(() => () => { if (held.current) holdPage(false); }, []);

  return (
    <div ref={ref} className="menu-sheet" id={MENU_ID} hidden data-lenis-prevent="">
      <nav className="menu-links" aria-label={t('menu')}>
        {NAV.map(([href, key, cls]) => {
          const here = isActive(pathname, href);
          return (
            <Link key={href} href={href} className={cls === 'hot' ? 'hot' : undefined} aria-current={here ? 'page' : undefined}>
              {here ? <Cut text={t(key).toUpperCase()} label={t(key)} className="menu-cut" plain /> : <span>{t(key)}</span>}
            </Link>
          );
        })}
      </nav>
      <p className="menu-note mono"><span className="tape" aria-hidden="true" />{t('free')}</p>
    </div>
  );
}
