'use client';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { prefersReduced, toast, catRain, endRain, memeSrc, catsOff, isCvPage, warmMeme } from '@/lib';
import { gsap } from '@/lib/gsap';
import { usePathname } from '@/i18n/navigation';
import { CAT_WORDS, KONAMI, MEME, SLOW_LOAD_MS } from '@/constants';

export function CatReactions() {
  const t = useTranslations('common');
  const eggToast = t('eggToast'), eggReduce = t('eggReduce'), offline = t('offline'), online = t('online'), loading = t('loading');
  const pathname = usePathname();

  // the offline corgi: fetched ahead on every page but the CV (warmMeme waits for load and idle time), and again when
  useEffect(() => {
    let cancel = warmMeme(MEME.offline);
    const again = () => { cancel(); cancel = warmMeme(MEME.offline); };
    let wasOff = catsOff();
    const mo = new MutationObserver(() => { const off = catsOff(); if (wasOff && !off) again(); wasOff = off; });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    addEventListener('online', again);
    return () => { cancel(); mo.disconnect(); removeEventListener('online', again); };
  }, [pathname]);

  useEffect(() => {
    let buf = '', ki = 0;
    const onKey = (e: KeyboardEvent) => {
      if (isCvPage()) return;
      const tg = e.target as HTMLElement | null;
      if (tg?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      ki = k === KONAMI[ki] ? ki + 1 : (k === KONAMI[0] ? 1 : 0);
      if (ki === KONAMI.length) { ki = 0; catRain({ eggToast, eggReduce }); return; }
      if (k.length === 1) { buf = (buf + k).slice(-4); if (CAT_WORDS.test(buf)) { buf = ''; catRain({ eggToast, eggReduce }); } }
    };
    const onOff = () => toast({ img: MEME.offline, text: offline, ms: 4000 });
    const onOn = () => toast({ text: online });
    addEventListener('keydown', onKey); addEventListener('offline', onOff); addEventListener('online', onOn);

    const mo = new MutationObserver(() => { if (catsOff()) endRain(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    let lt: ReturnType<typeof setTimeout> | undefined;
    const onLoad = () => {
      clearTimeout(lt); const lc = document.getElementById('loadcat'); if (!lc) return;
      if (!prefersReduced()) gsap.to(lc, { y: 40, opacity: 0, duration: 0.3, onComplete: () => lc.remove() }); else lc.remove();
    };
    if (document.readyState !== 'complete') {
      lt = setTimeout(() => {
        if (catsOff() || isCvPage() || document.readyState === 'complete' || document.getElementById('loadcat')) return;
        const lc = document.createElement('div'); lc.className = 'loadcat'; lc.id = 'loadcat'; lc.setAttribute('role', 'status');
        const im = document.createElement('img'); im.src = memeSrc(MEME.loading); im.alt = '';
        const sp = document.createElement('span'); sp.textContent = loading;
        lc.append(im, sp); document.body.appendChild(lc);
      }, Math.max(0, SLOW_LOAD_MS - performance.now()));
      addEventListener('load', onLoad);
    }

    return () => {
      removeEventListener('keydown', onKey); removeEventListener('offline', onOff); removeEventListener('online', onOn);
      removeEventListener('load', onLoad); clearTimeout(lt); mo.disconnect();
    };
  }, [eggToast, eggReduce, offline, online, loading]);

  return null;
}
