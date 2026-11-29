'use client';
import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Image from 'next/image';
import { prefersReduced, holdForModal, loadGsap } from '@/lib';
import { CASE_SWIPE, CASE_VIEWER_MOTION, CASE_VIEWER_SIZES, IMG_Q_SHOT } from '@/constants';
import type { CaseFilmTexts, CaseMedia, CaseViewerTexts } from '@/types';
import { CaseFilmPlayer } from '../case-film-player';

type Leaving = { tween: { kill: () => void } | null; clear: (() => void) | null };

type Open = (index: number, from: HTMLElement) => void;
const ViewerContext = createContext<Open>(() => {});
export const useCaseView = () => useContext(ViewerContext);

export function CaseViewer({ media, t, tf, children }: { media: CaseMedia[]; t: CaseViewerTexts; tf: CaseFilmTexts; children: ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const leaving = useRef<Leaving | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const dir = useRef(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [at, setAt] = useState(-1); // -1: closed
  const n = media.length, many = n > 1, cur = at >= 0 ? media[at] : null;
  const [opened, setOpened] = useState(0);

  // a close still under way is dropped (no half-faded table left behind)
  const stopLeaving = () => { const l = leaving.current; leaving.current = null; l?.tween?.kill(); l?.clear?.(); };
  const open: Open = (index, from) => {
    const d = dlg.current;
    if (!d) return;
    stopLeaving();
    if (d.open) { dir.current = 0; setAt(index); return; }
    opener.current = from;
    dir.current = 0;
    setAt(index);
    setOpened(c => c + 1);
    holdForModal(true);
    d.showModal();
    d.querySelector<HTMLButtonElement>('.vw-x')?.focus();
  };
  const go = (step: number) => { if (!many) return; dir.current = step; setAt(i => (i + step + n) % n); };
  const close = () => {
    const d = dlg.current, print = d?.querySelector('.vw-print');
    if (!d?.open || leaving.current) return;
    if (prefersReduced() || !print) { d.close(); return; }
    const l: Leaving = { tween: null, clear: null };
    leaving.current = l;
    const M = CASE_VIEWER_MOTION;
    void loadGsap().then(({ gsap }) => {
      if (leaving.current !== l) return;
      l.clear = () => gsap.set([d, print], { clearProps: 'all' });
      l.tween = gsap.timeline({ onComplete: () => d.close() })
        .to(print, { y: M.closeY, rotation: M.closeRotate, scale: M.closeScale, opacity: 0, duration: M.close, ease: 'power2.in' })
        .to(d, { opacity: 0, duration: M.close, ease: 'power2.in' }, 0);
    }, () => { leaving.current = null; d.close(); });
  };
  const onClose = () => {
    stopLeaving();
    setAt(-1);
    holdForModal(false);
    if (opener.current?.isConnected) opener.current.focus();
  };

  useEffect(() => {
    if (!opened || prefersReduced()) return;
    const print = dlg.current?.querySelector('.vw-print');
    if (!print) return;
    void loadGsap().then(({ gsap }) => {
      gsap.fromTo(print, { y: 50, rotation: -4, scale: 0.94, opacity: 0 },
        { y: 0, rotation: 0, scale: 1, opacity: 1, duration: CASE_VIEWER_MOTION.open, ease: 'back.out(1.6)' });
    }, () => {});
  }, [opened]);
  useEffect(() => {
    const step = dir.current;
    dir.current = 0;
    const el = box.current?.firstElementChild;
    if (!step || !el || prefersReduced()) return;
    void loadGsap().then(({ gsap }) => {
      gsap.fromTo(el, { x: step * CASE_VIEWER_MOTION.slideX, opacity: 0 }, { x: 0, opacity: 1, duration: CASE_VIEWER_MOTION.slide, ease: 'power3.out' });
    }, () => {});
  }, [at]);

  return (
    <ViewerContext.Provider value={open}>
      {children}
      <dialog ref={dlg} className="viewer" id="viewer" aria-labelledby="vw-cap" onClose={onClose}
        onCancel={e => { e.preventDefault(); close(); }}
        onKeyDown={e => {
          if (!many || (e.target as HTMLElement).closest('.vw-seek')) return;
          if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
          if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
        }}>
        <div className="vw-top">
          <span className="vw-no">{cur ? `${at + 1} ${t.of} ${n}` : ''}</span>
          <button type="button" className="btn p vw-x" onClick={close}>{t.close}</button>
        </div>
        <div className="vw-stage"
          onClick={e => { if (e.target === e.currentTarget) close(); }}
          onPointerDown={e => { swipe.current = e.pointerType !== 'mouse' && !(e.target as HTMLElement).closest('.vw-film') ? { x: e.clientX, y: e.clientY } : null; }}
          onPointerUp={e => {
            const s = swipe.current; swipe.current = null;
            if (!s) return;
            const dx = e.clientX - s.x, dy = e.clientY - s.y;
            if (Math.abs(dx) >= CASE_SWIPE.min && Math.abs(dx) > Math.abs(dy) * CASE_SWIPE.ratio) go(dx < 0 ? 1 : -1);
          }}
          onPointerCancel={() => { swipe.current = null; }}>
          <figure className="vw-print">
            <span className="tape" aria-hidden="true" />
            <div className="vw-hold" ref={box}>
              {cur?.kind === 'film' && cur.film ? (
                <CaseFilmPlayer key={at} film={cur.film} poster={cur.src} ratio={cur.w / cur.h} label={cur.caption} t={tf} />
              ) : cur ? (
                <div key={at} className="vw-media" style={{ '--ar': cur.w / cur.h } as CSSProperties}>
                  <Image src={cur.src} width={cur.w} height={cur.h} quality={IMG_Q_SHOT} sizes={CASE_VIEWER_SIZES} alt={cur.alt} loading="eager" />
                </div>
              ) : null}
            </div>
          </figure>
        </div>
        <div className="vw-bot">
          <button type="button" className="btn vw-prev" hidden={!many} onClick={() => go(-1)}>{t.prev}</button>
          <p className="vw-cap" id="vw-cap" aria-live="polite">{cur?.caption}</p>
          <button type="button" className="btn vw-next" hidden={!many} onClick={() => go(1)}>{t.next}</button>
        </div>
      </dialog>
    </ViewerContext.Provider>
  );
}
