'use client';
import { prefersReduced } from '@/lib';
import { gsap } from '@/lib/gsap';
import { usePressReveal } from '@/hooks/use-press-reveal';

export function WorksCta() {
  usePressReveal(() => {
    if (prefersReduced()) return;
    gsap.from('.wcta .q', { clipPath: 'inset(0 100% 0 0)', duration: 1.1, scrollTrigger: { trigger: '.wcta', start: 'top 80%', once: true } });
  });
  return null;
}
