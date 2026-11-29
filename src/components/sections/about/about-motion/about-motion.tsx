'use client';
import { prefersReduced } from '@/lib';
import { gsap } from '@/lib/gsap';
import { usePressReveal } from '@/hooks/use-press-reveal';

export function AboutMotion() {
  usePressReveal((_safe, { late }) => {
    if (prefersReduced()) return;
    gsap.to('#tl .rail i', { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '#tl', start: 'top 70%', end: 'bottom 60%', scrub: true } });
    gsap.utils.toArray<HTMLElement>('#tl .it').forEach(it => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: it, start: 'top 80%' } });
      tl.from(it.querySelector('.yr'), { xPercent: -40, opacity: 0, duration: 0.7 })
        .from(it.querySelector('.bd'), { y: 30, opacity: 0, duration: 0.7 }, '-=.45')
        .from(it.querySelector('.fail'), { xPercent: 30, rotation: 3, opacity: 0, duration: 0.6, ease: 'back.out(1.6)' }, '-=.4');
    });
    gsap.from('#pr6 .p', { y: 70, rotation: () => gsap.utils.random(-6, 6), opacity: 0, duration: 0.7, stagger: { each: 0.08, from: 'random' }, ease: 'back.out(1.4)', scrollTrigger: { trigger: '#pr6', start: 'top 80%' } });
    gsap.utils.toArray<HTMLElement>('#yn > div').forEach((col, i) => gsap.from(col.querySelectorAll('li'), { x: i ? 60 : -60, opacity: 0, duration: 0.55, stagger: 0.07, scrollTrigger: { trigger: col, start: 'top 80%' } }));
    if (!late) gsap.from('.ab-pic .stamp-s', { scale: 2.4, rotation: -40, opacity: 0, duration: 0.35, ease: 'power4.in', delay: 0.9 });
    if (!late) gsap.from('.memeph', { y: 60, rotation: 8, opacity: 0, duration: 0.8, ease: 'back.out(1.6)', delay: 0.3 });
    gsap.from('.ab-essay > *', { y: 30, opacity: 0, duration: 0.8, stagger: 0.1, scrollTrigger: { trigger: '.ab-essay', start: 'top 85%' } });
    gsap.from('.cta h2', { yPercent: 40, opacity: 0, duration: 0.9, scrollTrigger: { trigger: '.cta', start: 'top 85%' } });
    gsap.fromTo('.cta .btn', { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, stagger: 0.1, ease: 'back.out(2)', scrollTrigger: { trigger: '.cta', start: 'top 80%' } });
  });
  return null;
}
