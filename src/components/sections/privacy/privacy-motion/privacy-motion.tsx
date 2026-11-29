'use client';
import { prefersReduced, jumpTo } from '@/lib';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { usePressReveal } from '@/hooks/use-press-reveal';
import { TOC_JUMP_OFFSET } from '@/constants';

export function PrivacyMotion() {
  usePressReveal(() => {
    const links = gsap.utils.toArray<HTMLAnchorElement>('#toc a');
    const onClick = (e: MouseEvent) => {
      const a = e.currentTarget as HTMLAnchorElement, tg = document.querySelector<HTMLElement>(a.getAttribute('href')!);
      if (!tg) return;
      e.preventDefault(); e.stopPropagation();
      jumpTo(tg, TOC_JUMP_OFFSET);
    };
    links.forEach(a => a.addEventListener('click', onClick));
    gsap.utils.toArray<HTMLElement>('#doc section').forEach(s => ScrollTrigger.create({
      trigger: s, start: `top ${TOC_JUMP_OFFSET + 1}px`, end: `bottom ${TOC_JUMP_OFFSET + 1}px`,
      onToggle: self => { document.querySelector(`#toc a[href="#${s.id}"]`)?.classList.toggle('on', self.isActive); },
    }));
    if (!prefersReduced()) {
      gsap.from('.tldr', { y: 40, rotation: -2, opacity: 0, duration: 0.8, ease: 'back.out(1.4)', delay: 0.4 });
      gsap.from('.tldr li', { x: -30, opacity: 0, duration: 0.5, stagger: 0.08, delay: 0.7 });
      gsap.from('#toc li', { x: -40, opacity: 0, duration: 0.45, stagger: 0.05, delay: 0.5 });
      gsap.utils.toArray<HTMLElement>('#doc section').forEach(s => gsap.from(s.children, { y: 26, opacity: 0, duration: 0.6, stagger: 0.06, scrollTrigger: { trigger: s, start: 'top 85%' } }));
    }
    return () => links.forEach(a => a.removeEventListener('click', onClick));
  });
  return null;
}
