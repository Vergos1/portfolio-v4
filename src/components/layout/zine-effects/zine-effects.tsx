'use client';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { isPressCovering, onPressReveal, pressGo } from '@/lib';
import { ScrollTrigger } from '@/lib/gsap';
import { initZine } from '@/lib/zine';

export function ZineEffects() {
  const t = useTranslations('common');
  const phrases = t.raw('phrases') as string[];
  const copied = t('copied'), copyOk = t('copyOk'), copyFail = t('copyFail');

  useEffect(() => {
    const root = document.getElementById('main');
    if (!root) return;
    let cleanup = () => {}, id = 0;
    const late = !isPressCovering();
    const off = onPressReveal(() => {
      cleanup = initZine(root, { phrases, copied, copyOk, copyFail, navigate: pressGo, late });
      id = requestAnimationFrame(() => ScrollTrigger.refresh());
    });
    return () => { off(); cancelAnimationFrame(id); cleanup(); };
    // phrases/copied change only with the locale, which remounts the page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
