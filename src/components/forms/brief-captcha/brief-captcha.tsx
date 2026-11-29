'use client';
import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type {} from 'altcha/types/react';
import type { AltchaWidgetElement } from 'altcha';
import type { Strings } from 'altcha/types';
import { BRIEF_API, BRIEF_POW } from '@/constants';
import { ALTCHA_CONFIGURATION, loadAltcha, nextSettledState, setAltchaStrings, whenWidgetReady } from '@/lib';

export type BriefCaptchaHandle = {
  arm: () => void;
  solve: () => Promise<{ payload: string; issuedAt: number } | null>;
  rearm: () => void;
};

const CONFIGURATION = JSON.stringify(ALTCHA_CONFIGURATION);

export function BriefCaptcha({ ref, language, strings, note }: {
  ref: Ref<BriefCaptchaHandle>; language: 'uk' | 'en'; strings: Partial<Strings>; note: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const el = useRef<AltchaWidgetElement>(null);
  const ready = useRef<Promise<AltchaWidgetElement | null> | null>(null);
  const issuedAt = useRef(0);
  const payload = useRef<string | null>(null);

  const load = useCallback(() => (ready.current ??= loadAltcha()
    .then(() => {
      setAltchaStrings(language, strings);
      return el.current ? whenWidgetReady(el.current) : null;
    })
    .then(async w => {
      if (!w) return null;
      await w.configure({
        fetch: async (input, init) => { const res = await fetch(input, init); issuedAt.current = Date.now(); return res; },
        formatError: () => null,
      });
      w.addEventListener('statechange', e => {
        const d = (e as CustomEvent<{ state: string; payload: string | null }>).detail;
        payload.current = d?.state === 'verified' ? d.payload : null;
      });
      w.addEventListener('expired', () => w.reset());
      return w;
    })
    .catch(() => null)), [language, strings]);

  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { io.disconnect(); void load(); }
    }, { rootMargin: '600px 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, [load]);

  useEffect(() => { if (ready.current) setAltchaStrings(language, strings); }, [language, strings]);

  useImperativeHandle(ref, () => {
    const start = async () => {
      const w = await load();
      if (w && w.getState() === 'unverified') void w.verify();
      return w;
    };
    return {
      arm: () => { void start(); },
      solve: async () => {
        const w = await load();
        if (!w) return null;
        let state = w.getState() as string;
        if (state === 'verifying') state = await nextSettledState(w);
        if (state !== 'verified' || !payload.current) {
          const result = await w.verify();
          if (!result?.payload) return null;
          payload.current = result.payload;
        }
        return { payload: payload.current, issuedAt: issuedAt.current };
      },
      rearm: () => {
        payload.current = null;
        void load().then(w => { if (w) { w.reset(); void w.verify(); } });
      },
    };
  }, [load]);

  return (
    <div ref={box} className="pow">
      <altcha-widget ref={el} challenge={BRIEF_API.challenge} name="altcha" auto="off" type="checkbox" language={language} workers={BRIEF_POW.workers}
        configuration={CONFIGURATION} suppressHydrationWarning />
      <small className="pow-note">{note}</small>
    </div>
  );
}
