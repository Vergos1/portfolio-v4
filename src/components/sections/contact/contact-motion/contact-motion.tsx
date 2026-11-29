'use client';
import { prefersReduced } from '@/lib';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { usePressReveal } from '@/hooks/use-press-reveal';

export function ContactMotion() {
  usePressReveal((contextSafe, { late }) => {
    const reduce = prefersReduced();
    const offs: (() => void)[] = [];
    gsap.utils.toArray<HTMLDetailsElement>('#faq details').forEach(d => {
      const s = d.querySelector('summary')!, a = d.querySelector<HTMLElement>('.a')!;
      const onClick = contextSafe((e: Event) => {
        if (reduce) return;
        e.preventDefault();
        if (d.open) gsap.to(a, { height: 0, opacity: 0, duration: 0.35, ease: 'power2.in', onComplete: () => { d.open = false; gsap.set(a, { clearProps: 'all' }); ScrollTrigger.refresh(); } });
        else {
          d.open = true;
          gsap.from(a, { height: 0, opacity: 0, duration: 0.45, ease: 'power3.out', onComplete: () => { gsap.set(a, { clearProps: 'all' }); ScrollTrigger.refresh(); } });
          gsap.from(a.querySelectorAll('p'), { y: 14, opacity: 0, duration: 0.4, stagger: 0.06, delay: 0.1 });
        }
      });
      s.addEventListener('click', onClick);
      offs.push(() => s.removeEventListener('click', onClick));
    });

    if (!reduce) {
      if (!late) gsap.from(['.ct .side h2', '.ct .side > p', '.ct .side .ringrow', '.ct .side .lnk'], { y: 30, duration: 0.7, stagger: 0.08, delay: 0.3 });
      gsap.from('#next .s', { y: 60, rotation: () => gsap.utils.random(-5, 5), opacity: 0, duration: 0.7, stagger: 0.12, ease: 'back.out(1.5)', scrollTrigger: { trigger: '#next', start: 'top 82%' } });
      gsap.from('#next .s .n', { scale: 2, opacity: 0, duration: 0.45, stagger: 0.12, ease: 'power4.in', delay: 0.2, scrollTrigger: { trigger: '#next', start: 'top 82%' } });
      gsap.from('#faq details', { x: 80, opacity: 0, duration: 0.5, stagger: 0.06, scrollTrigger: { trigger: '#faq', start: 'top 85%' } });
    }
    return () => offs.forEach(f => f());
  });
  return null;
}
