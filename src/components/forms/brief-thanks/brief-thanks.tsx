'use client';
import { useImperativeHandle, useRef, type Ref } from 'react';
import Image from 'next/image';
import { prefersReduced, holdForModal, loadGsap } from '@/lib';

export type BriefThanksHandle = { open: () => void };

export function BriefThanks({ ref, id, title, close, kittenAlt, kittenCap }: {
  ref: Ref<BriefThanksHandle>; id: string; title: string; close: string; kittenAlt: string; kittenCap: string;
}) {
  const dlgRef = useRef<HTMLDialogElement>(null);

  useImperativeHandle(ref, () => ({
    open: () => {
      const dlg = dlgRef.current; if (!dlg) return;
      holdForModal(true);
      dlg.showModal();
      (dlg.querySelector('.th-ok') as HTMLButtonElement | null)?.focus();
      if (prefersReduced()) return;
      const card = dlg.querySelector('.th-card'), m = dlg.querySelector('.meme');
      void loadGsap().then(({ gsap }) => {
        const tl = gsap.timeline();
        tl.fromTo(card, { y: 60, rotation: -6, opacity: 0, scale: 0.9 }, { y: 0, rotation: -1.5, opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(1.8)' });
        if (m) tl.fromTo(m, { scale: 1.9, rotation: -24, opacity: 0 }, { scale: 1, rotation: 3, opacity: 1, duration: 0.4, ease: 'power4.in' }, '-=.2');
      }, () => {});
    },
  }), []);

  const onClose = () => holdForModal(false);

  return (
    <dialog ref={dlgRef} className="thanks" aria-labelledby={id}
      onClose={onClose} onClick={e => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
      <div className="th-card">
        <button type="button" className="th-x" aria-label={close} onClick={() => dlgRef.current?.close()}>×</button>
        <p className="th-t" id={id}>{title}</p>
        <figure className="meme" style={{ margin: 0 }}>
          <span className="tape" aria-hidden="true" />
          <Image src="/memes/m46.jpg" width={640} height={533} alt={kittenAlt} sizes="230px" />
          <figcaption>{kittenCap}</figcaption>
        </figure>
        <button type="button" className="btn th-ok" onClick={() => dlgRef.current?.close()}>{close}</button>
      </div>
    </dialog>
  );
}
