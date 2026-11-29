'use client';
import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { finePointer } from '@/lib';
import { LAB_HOST, LAB_NUMBER_LOCALE } from '@/constants';
import type { LabDemoContext, LabDemoEntry, LabDemoHandle, LabDemoModule, LabMessageValues } from '@/types';
import { LAB_DEMOS } from './lab-speed-demos.registry';

export function LabSpeedDemos({ locale }: { locale: string }) {
  const t = useTranslations('lab');

  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const tag = LAB_NUMBER_LOCALE[locale] ?? locale;
    const live = new Map<string, LabDemoHandle>();
    const vis = new Map<string, boolean>();
    const frames = new Set<number>();
    let alive = true;

    const ctxOf = (root: HTMLElement): LabDemoContext => {
      const lr = root.querySelector<HTMLElement>('.live');
      return {
        root, reduced: mq.matches, fine: finePointer(), locale: tag,
        t: (k: string, v?: LabMessageValues) => t(k, v),
        raw: (k: string) => t.raw(k),
        announce: text => {
          if (!lr) return;
          lr.textContent = '';
          const id = requestAnimationFrame(() => { frames.delete(id); lr.textContent = text; });
          frames.add(id);
        },
      };
    };
    const run = (id: string) => {
      const h = live.get(id); if (!h) return;
      if (vis.get(id) && !document.hidden) h.resume(); else h.pause();
    };
    const mount = (e: LabDemoEntry, mod: LabDemoModule) => {
      const root = document.getElementById(e.id);
      if (!alive || !root || live.has(e.id)) return;
      live.set(e.id, mod.mount(ctxOf(root)));
      run(e.id);
    };
    const mods = new Map<string, LabDemoModule>();

    const near = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      near.unobserve(en.target);
      const e = LAB_DEMOS.find(r => r.id === en.target.id);
      if (e) e.load().then(mod => { mods.set(e.id, mod); mount(e, mod); }, () => {});
    }), { rootMargin: LAB_HOST.NEAR_MARGIN });
    const io = new IntersectionObserver(es => es.forEach(en => { vis.set(en.target.id, en.isIntersecting); run(en.target.id); }), { rootMargin: LAB_HOST.VISIBLE_MARGIN });
    for (const e of LAB_DEMOS) {
      const el = document.getElementById(e.id); if (!el) continue;
      near.observe(el); io.observe(el);
    }
    const onVisibility = () => live.forEach((_, id) => run(id));
    const onMotion = () => [...live].forEach(([id, h]) => {
      h.destroy(); live.delete(id);
      const e = LAB_DEMOS.find(r => r.id === id), mod = mods.get(id);
      if (e && mod) mount(e, mod);
    });
    document.addEventListener('visibilitychange', onVisibility);
    mq.addEventListener('change', onMotion);

    return () => {
      alive = false;
      near.disconnect(); io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      mq.removeEventListener('change', onMotion);
      frames.forEach(cancelAnimationFrame);
      live.forEach(h => h.destroy()); live.clear();
    };
  }, [locale, t]);

  return null;
}
