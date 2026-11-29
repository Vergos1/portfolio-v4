import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { gsap } from '@/lib/gsap';
import { LAB_LAYOUT_SHIFT as C } from '@/constants';

gsap.registerPlugin(DrawSVGPlugin);
import type { LabDemoContext } from '@/types';
import { esc } from './layout-shift.frame';

export type FrameRect = { x: number; y: number; w: number; h: number };

const LOOP = 'M30 14C58 2 104 6 116 26C126 44 106 64 70 69C36 73 8 62 7 42C6 30 13 22 22 17';

export const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), Math.max(a, b));
export const xy = (el: HTMLElement, x: number, y: number) => { el.style.setProperty('--x', x.toFixed(1)); el.style.setProperty('--y', y.toFixed(1)); };
export const rectVars = (el: HTMLElement, r: FrameRect) => { xy(el, r.x, r.y); el.style.setProperty('--w', r.w.toFixed(1)); el.style.setProperty('--h', r.h.toFixed(1)); };

type Deps = {
  marks: HTMLElement; phone: HTMLElement; t: LabDemoContext['t'];
  k: () => number;
  moving: boolean;
  anim: (fn: () => void) => void;
};

export function layoutShiftMarks({ marks, phone, t, k, moving, anim }: Deps) {
  const mkAt = (x: number, y: number) => { const m = document.createElement('div'); m.className = 'mk'; xy(m, x, y); marks.appendChild(m); return m; };
  return {
    hit(x: number, y: number) {
      const m = mkAt(x, y), s = document.createElement('b');
      s.className = 'st8'; s.textContent = t('d8stampHit'); m.appendChild(s);
      const hw = (s.offsetWidth / 2 + 6) / k(), hh = (s.offsetHeight / 2 + 6) / k();
      xy(m, clamp(x, hw, C.VW - hw), clamp(y, hh, C.VH - hh));
      if (!moving) { s.style.transform = 'translate(-50%,-50%) rotate(-12deg)'; return; }
      anim(() => gsap.timeline()
        .fromTo(s, { xPercent: -50, yPercent: -50, opacity: 0, scale: 2.6, rotation: -30 }, { opacity: 1, scale: 1, rotation: -12, duration: 0.32, ease: 'power4.in' })
        .to(phone, { keyframes: { y: [0, 7, -3, 1, 0] }, duration: 0.38, ease: 'none' }));
    },
    sub(x: number, y: number) {
      const kk = k();
      const m = mkAt(clamp(x, 62 / kk, C.VW - 62 / kk), clamp(y, 37 / kk, C.VH - 37 / kk));
      m.innerHTML = `<svg class="loop8" viewBox="0 0 124 74"><path d="${LOOP}"/></svg>`;
      const path = m.querySelector('path')!;
      const sm = mkAt(x, y), st = document.createElement('span');
      st.className = 'slap'; st.textContent = t('d8stickerSub'); sm.appendChild(st);
      const hw = (st.offsetWidth / 2 + 8) / kk, sh = st.offsetHeight;
      const dy = y > C.VH * 0.6 || (C.VH - y) * kk < 44 + sh ? -(44 + sh) : 44;
      xy(sm, clamp(x, hw, C.VW - hw), y);
      if (!moving) { st.style.transform = `translate(-50%,${dy}px) rotate(6deg)`; return; }
      anim(() => {
        gsap.fromTo(path, { drawSVG: '0%' }, { drawSVG: '100%', duration: 0.45, ease: 'power2.out' });
        gsap.fromTo(st, { xPercent: -50, y: dy, opacity: 0, scale: 2.2, rotation: -30 }, { opacity: 1, scale: 1, rotation: 6, duration: 0.35, ease: 'power4.in', delay: 0.15 });
      });
    },
    miss(x: number, y: number) { const m = mkAt(x, y); m.innerHTML = '<i class="x8"></i>'; },
    overlay(a: FrameRect, b: FrameRect) {
      const ov = document.createElement('div'), moved = Math.round(Math.hypot(b.x - a.x, b.y - a.y));
      const box = (r: FrameRect, cls: string, label: string) => `<i class="bx ${cls}" style="--x:${r.x.toFixed(1)};--y:${r.y.toFixed(1)};--w:${r.w.toFixed(1)};--h:${r.h.toFixed(1)}"><b class="chip8">${esc(label)}</b></i>`;
      if (moved < 1) ov.innerHTML = box(b, 'now', t('d8moved', { px: 0 }));
      else {
        const down = b.y > a.y, cx1 = a.x + a.w / 2, cx2 = b.x + b.w / 2;
        const y1 = down ? a.y + a.h + 4 : a.y - 4, y2 = down ? b.y - 4 : b.y + b.h + 4, s = down ? -1 : 1;
        ov.innerHTML = `<svg class="ln8" viewBox="0 0 ${C.VW} ${C.VH}" preserveAspectRatio="none"><path d="M${cx1.toFixed(1)} ${y1.toFixed(1)}L${cx2.toFixed(1)} ${y2.toFixed(1)}"/><path d="M${(cx2 - 6).toFixed(1)} ${(y2 + s * 10).toFixed(1)}L${cx2.toFixed(1)} ${y2.toFixed(1)}L${(cx2 + 6).toFixed(1)} ${(y2 + s * 10).toFixed(1)}"/></svg>`
          + box(a, 'was', t('d8was')) + box(b, 'now', t('d8now'))
          + `<b class="mv8" style="--x:${((cx1 + cx2) / 2).toFixed(1)};--y:${((y1 + y2) / 2).toFixed(1)}">${esc(t('d8moved', { px: moved }))}</b>`;
      }
      marks.insertBefore(ov, marks.firstChild);
      anim(() => gsap.from(ov, { opacity: 0, duration: 0.25, ease: 'none' }));
    },
  };
}
