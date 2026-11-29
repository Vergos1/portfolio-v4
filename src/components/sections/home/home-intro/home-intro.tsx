'use client';
import { prefersReduced } from '@/lib';
import { gsap, HAND_BACK } from '@/lib/gsap';
import { flyIn } from '@/lib/zine';
import { usePressReveal } from '@/hooks/use-press-reveal';

export function HomeIntro() {
  usePressReveal((_safe, { late }) => {
    if (prefersReduced()) return;
    if (!late) gsap.timeline({ delay: 0.15 })
      .from('.hero .meta span', { yPercent: 100, opacity: 0, duration: 0.6, stagger: 0.06 })
      .from('.hero h1 .solid', { y: 40, opacity: 0, duration: 0.8 }, '<.1')
      .add(flyIn(document.querySelector('#h1 [data-cut]')), '<.15')
      .from('.hero .sub > *', { y: 24, duration: 0.8, stagger: 0.1 }, '-=.6') // first-screen text is never hidden: it only moves in (an invisible element cannot be the page's largest paint)
      .from('.hero .side .taped', { y: -220, rotation: -28, opacity: 0, duration: 1, ease: 'back.out(1.4)', ...HAND_BACK }, '-=.9')
      .from('.ringbtn', { scale: 0, rotation: -180, duration: 0.9, ease: 'back.out(1.8)' }, '-=.6')
      .from('#stickers .stk', { scale: 0, rotation: () => gsap.utils.random(-200, 200), duration: 0.7, ease: 'back.out(2.2)', stagger: 0.12 }, '-=.6');
    gsap.from('.about .pic .taped', { rotation: -14, y: 120, opacity: 0, duration: 1.1, ease: 'back.out(1.3)', clearProps: HAND_BACK.clearProps, stagger: { each: 0.15, onComplete: HAND_BACK.onComplete }, scrollTrigger: { trigger: '.about .grid', start: 'top 75%' } });
    gsap.from('.about mark', { backgroundSize: '0% 100%', duration: 0.8, scrollTrigger: { trigger: '.about mark', start: 'top 80%' } });
    gsap.utils.toArray<HTMLElement>('.note').forEach((n, i) => gsap.from(n, { xPercent: 100, duration: 0.8, delay: i * 0.1, ease: 'power4.out', scrollTrigger: { trigger: '.about .notes', start: 'top 80%' } }));
  });
  return null;
}
