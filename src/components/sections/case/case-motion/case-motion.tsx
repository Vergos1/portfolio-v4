'use client';
import { SplitText } from 'gsap/SplitText';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import { prefersReduced } from '@/lib';
import { gsap, ScrollTrigger } from '@/lib/gsap';
import { usePressReveal } from '@/hooks/use-press-reveal';

const CHARS = 'АБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ';

export function CaseMotion({ nextHref }: { nextHref: string }) {
  usePressReveal((_safe, { late }) => {
    if (prefersReduced()) return;
    gsap.registerPlugin(SplitText, ScrambleTextPlugin); // only the case page uses them: they stay out of the shared chunk
    const next = document.querySelector<HTMLAnchorElement>('#cnext');

    if (!late) gsap.from('#cmeta > div', { y: -30, opacity: 0, duration: 0.6, stagger: 0.07, delay: 0.55, ease: 'back.out(2)' });
    if (!late) gsap.from('#cstack .dymo', { scale: 0, rotation: () => gsap.utils.random(-30, 30), duration: 0.5, stagger: 0.06, delay: 0.8, ease: 'back.out(3)' });

    const pr = document.querySelector<HTMLElement>('#cprint');
    if (pr) {
      if (!late) gsap.timeline({ delay: 0.7 })
        .from(pr, { y: 140, rotation: -4, opacity: 0, duration: 1, ease: 'back.out(1.3)' })
        .from(pr.querySelector('.cv'), { clipPath: 'inset(0 0 100% 0)', duration: 1.1 }, '-=.6')
        .from(pr.querySelector('.tape'), { scaleX: 0, rotation: -60, duration: 0.45, ease: 'back.out(3)' }, '-=1');
      const img = pr.querySelector('img');
      if (img) gsap.fromTo(img, { scale: 1.12 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: pr, start: 'top 80%', end: 'bottom top', scrub: true } });
    }

    const splits: SplitText[] = [];
    document.querySelectorAll<HTMLElement>('#ctask p').forEach(p => splits.push(SplitText.create(p, { type: 'lines', mask: 'lines', autoSplit: true,
      onSplit: s => gsap.from(s.lines, { yPercent: 110, duration: 0.8, stagger: 0.07, ease: 'power3.out', scrollTrigger: { trigger: p, start: 'top 82%', once: true } }) })));
    gsap.from('#cshort', { clipPath: 'inset(0 100% 0 0)', duration: 1, scrollTrigger: { trigger: '#cshort', start: 'top 85%', once: true } });

    // did: numbers stamp in, rows slide with an overlap. Each row plays from a trigger of its own, not from a
    document.querySelectorAll('#cdid li').forEach(li => {
      const tl = gsap.timeline({ paused: true })
        .from(li.querySelector('.n'), { scale: 2.4, rotation: -25, opacity: 0, duration: 0.35, ease: 'power4.in' })
        .from(li.querySelector('p'), { x: 80, opacity: 0, duration: 0.7, ease: 'power3.out' }, '-=.1');
      ScrollTrigger.create({ trigger: li, start: 'top 88%', once: true, onEnter: () => tl.play() });
    });

    document.querySelectorAll<HTMLElement>('.proofs .tile').forEach(s => {
      const tl = gsap.timeline({ paused: true })
        .from(s, { y: 90, rotation: gsap.utils.random(-7, 7), opacity: 0, duration: 0.8, ease: 'back.out(1.4)' })
        .from(s.querySelector('.tape'), { scaleX: 0, rotation: -50, duration: 0.35, ease: 'back.out(3)' }, '-=.25');
      ScrollTrigger.create({ trigger: s, start: 'top 90%', once: true, onEnter: () => tl.play() });
    });
    document.querySelectorAll('.ndabox .lbl').forEach(l => gsap.from(l, { scale: 2.4, rotation: -30, opacity: 0, duration: 0.35, ease: 'power4.in', scrollTrigger: { trigger: l, start: 'top 85%', once: true }, delay: 0.6 }));

    const q = document.querySelector<HTMLElement>('#cquote blockquote p');
    if (q) splits.push(SplitText.create(q, { type: 'lines', mask: 'lines', autoSplit: true,
      onSplit: s => gsap.from(s.lines, { yPercent: 105, duration: 0.9, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: q, start: 'top 80%', once: true } }) }));
    if (document.querySelector('#cquote')) gsap.from('#cquote .mk', { rotation: -90, scale: 0.3, opacity: 0, duration: 0.9, ease: 'back.out(2)', scrollTrigger: { trigger: '#cquote', start: 'top 80%', once: true } });

    if (next) {
      const b = next.querySelector<HTMLElement>('.l b')!, img = next.querySelectorAll('.r img, .r .pv');
      // the trigger line is inside the screen: a cover still below it waits off to the right instead of jumping there on enter
      if (next.getBoundingClientRect().top > innerHeight * 0.8) gsap.set(img, { xPercent: 30, scale: 1.3 });
      ScrollTrigger.create({ trigger: next, start: 'top 80%', once: true, onEnter: () => {
        gsap.to(b, { duration: 1, scrambleText: { text: b.textContent || '', chars: CHARS, speed: 0.6 } });
        gsap.fromTo(img, { xPercent: 30, scale: 1.3 }, { xPercent: 0, scale: 1, duration: 1.2, ease: 'power3.out' });
      } });
    }
    return () => { splits.forEach(s => s.revert()); };
  }, { dependencies: [nextHref] });

  return null;
}
