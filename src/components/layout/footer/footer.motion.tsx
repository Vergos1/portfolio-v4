'use client';
import { prefersReduced } from '@/lib';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { usePressReveal } from '@/hooks/use-press-reveal';

export function FooterMotion({ name }: { name: string }) {
  usePressReveal(() => {
    if (prefersReduced()) return;
    const foot = document.querySelector<HTMLElement>('footer');
    if (!foot) return;
    const letters = gsap.utils.toArray<HTMLElement>('.big b span', foot);
    gsap.set(letters, { opacity: 0 });
    ScrollTrigger.create({
      trigger: foot, start: 'top 92%', once: true,
      onEnter: () => gsap.fromTo(letters, { y: -260, rotation: () => gsap.utils.random(-50, 50), opacity: 0 },
        { y: 0, rotation: 0, opacity: 1, duration: 1, ease: 'bounce.out', stagger: 0.07 }),
    });
  }, { dependencies: [name] });
  return null;
}
