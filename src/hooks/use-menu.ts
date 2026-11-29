'use client';
import { useCallback, useEffect, useState, type RefObject } from 'react';
import { isPressCovering, inertSiblings } from '@/lib';
import { MENU_WIDE_QUERY } from '@/constants';

type Close = { instant?: boolean; focus?: boolean };
export type MenuRefs = { button: RefObject<HTMLButtonElement | null>; header: RefObject<HTMLElement | null>; sheet: RefObject<HTMLDivElement | null> };

export function useMenu(pathname: string, { button, header: headerRef, sheet: sheetRef }: MenuRefs) {
  const [state, setState] = useState<{ on: string | null; instant: boolean }>({ on: null, instant: false });
  const open = state.on === pathname;
  const instant = state.instant || (state.on !== null && !open);

  const close = useCallback((how: Close = {}) => {
    setState(s => (s.on === null ? s : { on: null, instant: !!how.instant }));
    if (how.focus) button.current?.focus({ preventScroll: true });
  }, [button]);
  const toggle = () => (open ? close({ focus: true }) : setState({ on: pathname, instant: false }));

  useEffect(() => {
    const header = headerRef.current, sheet = sheetRef.current;
    if (!open || !header || !sheet) return;
    const release = inertSiblings([header, sheet]);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !isPressCovering()) close({ focus: true }); };
    const wide = matchMedia(MENU_WIDE_QUERY);
    const onWide = (e: MediaQueryListEvent) => { if (e.matches) close({ instant: true }); };
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) close({ instant: true }); };
    // capture on document: after the press (window, capture), before Next's <Link> (React, bubble) sees the click
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!(a instanceof HTMLAnchorElement) || a.closest('.lang') || !(sheet.contains(a) || header.contains(a))) return;
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || url.hash) return;
      const inSheet = sheet.contains(a);
      if (inSheet) e.preventDefault();
      close({ focus: inSheet });
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick, true);
    wide.addEventListener('change', onWide);
    addEventListener('pageshow', onShow);
    return () => {
      release();
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick, true);
      wide.removeEventListener('change', onWide);
      removeEventListener('pageshow', onShow);
    };
  }, [open, close, headerRef, sheetRef]);

  return { open, instant, toggle };
}
