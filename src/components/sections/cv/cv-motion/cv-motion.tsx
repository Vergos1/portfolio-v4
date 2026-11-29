'use client';
import { useEffect } from 'react';
import { prefersReduced, onPressReveal, isPressCovering, inPlainView } from '@/lib';
import { gsap } from '@/lib/gsap';

export function CvMotion() {
  useEffect(() => {
    const root = document.getElementById('main');
    if (!root) return;
    const reduce = prefersReduced();
    const btn = root.querySelector<HTMLButtonElement>('#pdf'), note = root.querySelector<HTMLElement>('#pdfnote');
    const ctx = gsap.context(() => {}, root);

    const onPdf = () => {
      if (!btn || !note) return;
      const open = note.hidden; note.hidden = !open; btn.setAttribute('aria-expanded', String(open));
      if (open && !reduce) ctx.add(() => gsap.from(note, { y: -10, opacity: 0, duration: 0.4, ease: 'back.out(2)' }));
    };
    btn?.addEventListener('click', onPdf);

    const late = !isPressCovering();
    const seen = (el: Element) => late && inPlainView(el);
    const off = reduce ? () => {} : onPressReveal(() => ctx.add(() => {
      root.querySelectorAll<HTMLElement>('.cvrow').forEach(row => {
        if (seen(row)) return;
        const r = row.querySelector('.rule');
        gsap.from(r, { scaleX: 0, duration: 1.1, ease: 'zine', scrollTrigger: { trigger: row, start: 'top 88%', once: true } });
        gsap.from(row.querySelector('h2'), { x: -24, opacity: 0, duration: 0.7, scrollTrigger: { trigger: row, start: 'top 88%', once: true } });
      });
      root.querySelectorAll<HTMLElement>('.job').forEach(j => !seen(j) && gsap.from(j, { y: 26, opacity: 0, duration: 0.7, scrollTrigger: { trigger: j, start: 'top 90%', once: true } }));
      if (!late) gsap.from(root.querySelectorAll('.cvtop > div'), { y: 20, opacity: 0, duration: 0.6, stagger: 0.06, delay: 0.4 });
    }));

    return () => { off(); btn?.removeEventListener('click', onPdf); ctx.revert(); };
  }, []);

  return null;
}
