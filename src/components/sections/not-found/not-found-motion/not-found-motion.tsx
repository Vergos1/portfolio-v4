'use client';
import { prefersReduced, finePointer } from '@/lib';
import { gsap } from '@/lib/gsap';
import { usePressReveal } from '@/hooks/use-press-reveal';

export function NotFoundMotion() {
  usePressReveal((_safe, { late }) => {
    if (prefersReduced()) return;
    if (!late) introOf404();
    if (!finePointer()) return;
    const st = document.querySelector<HTMLElement>('.e404 .stage');
    const targets = [document.querySelector('.e404 .stage .meme'), document.querySelector('.big404')].filter(Boolean);
    if (!st || !targets.length) return;
    const qx = gsap.quickTo(targets, 'x', { duration: 0.6 }), qy = gsap.quickTo(targets, 'y', { duration: 0.6 });
    const move = (e: PointerEvent) => { const r = st.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.06); qy((e.clientY - r.top - r.height / 2) * 0.06); };
    const leave = () => { qx(0); qy(0); };
    st.addEventListener('pointermove', move); st.addEventListener('pointerleave', leave);
    return () => { st.removeEventListener('pointermove', move); st.removeEventListener('pointerleave', leave); };
  });
  return null;
}

function introOf404() {
  gsap.from('.e404 .ghost', { yPercent: 60, opacity: 0, duration: 1.2, delay: 0.2 });
  gsap.to('.e404 .stage', { keyframes: { x: [0, -8, 6, -3, 0] }, duration: 0.35, ease: 'none', delay: 0.65 });
  gsap.from('.e404 .code', { y: 20, opacity: 0, duration: 0.5, delay: 0.5 });
  gsap.from('.e404 .msg > p', { y: 30, opacity: 0, duration: 0.7, delay: 0.8 });
  gsap.fromTo('.e404 .row .btn', { scale: 0.5, rotation: () => gsap.utils.random(-12, 12), opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.5, stagger: 0.08, ease: 'back.out(2)', delay: 1 });
  gsap.fromTo('.e404 .hint', { opacity: 0 }, { opacity: 1, duration: 0.6, delay: 1.3 });
  const letters = gsap.utils.toArray<HTMLElement>('.big404 .c');
  if (letters.length) gsap.from(letters, { y: -400, rotation: () => gsap.utils.random(-60, 60), duration: 0.8, stagger: 0.12, ease: 'bounce.out', delay: 0.2 });
}
