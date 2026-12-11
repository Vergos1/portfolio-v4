'use client';
import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { usePathname } from '@/i18n/navigation';
import { prefersReduced, setLenis, onNativeScrollReset, onPressReveal, oncePerDocument, pressArrived, isPressCovering } from '@/lib';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { startScrollMotion, keepRollsClear, type ScrollMotion } from '@/lib/scroll-motion';
import { HEADER_HIDE_AFTER, HEADER_HIDE_RUN, HEADER_ID, HEADER_STATIC_MEDIA, LENIS_NATIVE_SCROLL } from '@/constants';

export function SiteRuntime({ balls = true }: { balls?: boolean }) {
  const pathname = usePathname();
  const rolls = useRef<HTMLDivElement>(null);
  const motion = useRef<ScrollMotion | null>(null);

  useEffect(() => {
    const reduce = prefersReduced();
    const cleanups: (() => void)[] = [];

    // header intro: explicit fromTo + revert, so React's double effect run in dev can't leave it stuck off-screen.
    // clearProps: GSAP leaves translate/rotate/scale: none inline on what it moves, which would beat .top.hide{translate}
    // It slides in once per document, when the press sheet starts to leave: not again after the УКР/ENG remount of this
    if (!reduce && !pressArrived() && !isPressCovering()) oncePerDocument('header-intro');
    else if (!reduce && !pressArrived()) {
      let intro: gsap.core.Tween | undefined;
      const off = onPressReveal(() => {
        if (oncePerDocument('header-intro')) intro = gsap.fromTo('.top', { yPercent: -100 }, { yPercent: 0, duration: 0.7, delay: 0.1, clearProps: 'transform' });
      });
      cleanups.push(() => { off(); intro?.revert(); });
    }

    if (!reduce) {
      // a long brief message scrolls inside its field, not the page
      const lenis = new Lenis({ lerp: 0.1, prevent: (node: HTMLElement) => node.matches(LENIS_NATIVE_SCROLL) && node.scrollHeight > node.clientHeight });
      setLenis(lenis);
      lenis.on('scroll', ScrollTrigger.update);
      onNativeScrollReset(() => ScrollTrigger.update()); // resetScroll without Lenis: resync cached positions
      const raf = (time: number) => lenis.raf(time * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      let lastY = 0, anchor = 0, down = false;
      const staticHeader = matchMedia(HEADER_STATIC_MEDIA);
      lenis.on('scroll', ({ scroll }: { scroll: number }) => {
        if (staticHeader.matches) return;
        // a scroll event in place (Lenis taking over a native jump, a resize) leaves the header as it is: only a move decides
        if (scroll === lastY) return;
        const goingDown = scroll > lastY;
        // a finger's tremor or the end-of-page bounce flips the direction by a few px: the header answers only to a real run
        if (goingDown !== down) { down = goingDown; anchor = lastY; }
        lastY = scroll;
        if (Math.abs(scroll - anchor) < HEADER_HIDE_RUN && scroll > 0) return;
        const top = document.getElementById(HEADER_ID);
        if (top) top.classList.toggle('hide', scroll > HEADER_HIDE_AFTER && down);
      });
      cleanups.push(() => { gsap.ticker.remove(raf); lenis.destroy(); setLenis(null); onNativeScrollReset(null); });
    }

    if (reduce) return () => cleanups.forEach(f => f());

    const offReveal = onPressReveal(() => { motion.current = startScrollMotion(rolls.current); });
    cleanups.push(() => { offReveal(); motion.current?.stop(); motion.current = null; });
    return () => cleanups.forEach(f => f());
  }, []);

  useEffect(() => {
    motion.current?.spinPage();
    return rolls.current ? keepRollsClear(rolls.current) : undefined;
  }, [pathname]);

  if (!balls) return null;
  return (
    <div className="rolls" ref={rolls} aria-hidden="true"><i className="roll r1" /><i className="roll r2" /><i className="roll r3" /></div>
  );
}
