'use client';
import { useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { CoverVideo } from '@/components/ui';
import { IMG_W, IMG_H, WALL_EAGER } from '@/constants';
import type { Project, ProjectType } from '@/types';
import { slots } from './works-wall.layout';
import { WorksWallMotion } from './works-wall.motion.lazy';

type Texts = {
  cntForms: Record<string, string>; fLabel: string; wallLabel: string; peek: string; ndaMark: string;
  filters: Record<'all' | ProjectType, string>; types: Record<ProjectType, string>;
};

const ORDER: ('all' | ProjectType)[] = ['all', 'shop', 'cabinet', 'site', 'motion', 'bot', 'app'];
const FROT = [-1.5, 1, -0.5, 1.5, -1, 0.8, -0.7];
const CROT = [-1.2, 0.9, -0.6, 1.4, -0.9, 0.7, -1.5, 1];
const TAPES = ['', ' r', ' l'];
const pad = (v: number) => String(v).padStart(2, '0');

export function WorksWall({ projects, t }: { projects: Project[]; t: Texts }) {
  // the element in state, not a ref: the lazy motion child mounts only once the wall exists
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const locale = useLocale();
  const n = (type: 'all' | ProjectType) => (type === 'all' ? projects.length : projects.filter(p => p.type === type).length);
  const initial = slots(projects.length);

  return (
    <div ref={setRoot}>
      {root && <WorksWallMotion root={root} />}
      <div className="wbar">
        <div className="cnt" aria-live="polite" data-forms={JSON.stringify(t.cntForms)}><b>{pad(projects.length)}</b><span>{t.cntForms[new Intl.PluralRules(locale).select(projects.length)]}</span></div>
        <div className="filters" role="group" aria-label={t.fLabel}>
          {ORDER.filter(k => n(k)).map((k, i) => (
            <button key={k} type="button" data-f={k} aria-pressed={k === 'all'} style={{ '--r': `${FROT[i]}deg` } as CSSProperties}>
              {t.filters[k]}<sup>{n(k)}</sup>
            </button>
          ))}
        </div>
      </div>

      <section className="wall" aria-labelledby="wall-h">
        <h2 className="sr" id="wall-h">{t.wallLabel}</h2>
        {projects.map((p, i) => (
          <Link key={p.slug} className={'wcard' + (initial[i].big ? ' big' : '')} href={`/works/${p.slug}`} data-type={p.type} data-slug={p.slug}
            style={{ '--rot': `${CROT[i % 8]}deg`, '--col': initial[i].col } as CSSProperties}>
            <div className="pr">
              <span className={'tape' + TAPES[i % 3]} aria-hidden="true" />
              {p.nda && <span className="nda" aria-hidden="true">NDA</span>}
              <div className="cv">
                <Image src={p.cover} width={IMG_W} height={IMG_H} alt={`${p.title}: ${p.client}`}
                  // width: per the next/image docs that is eager + high priority, not preload (which is for one sure LCP)
                  loading={i < WALL_EAGER ? 'eager' : 'lazy'} fetchPriority={i < WALL_EAGER ? 'high' : 'auto'}
                  sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 60vw" />
                {p.video && <CoverVideo video={p.video} host=".wcard" />}
              </div>
              <div className="bd">
                <div className="meta"><span className={`chip ${p.type}`}>{t.types[p.type]}</span><span className="yr">{p.year}</span>{p.nda && <span className="yr">{t.ndaMark}</span>}</div>
                <h3>{p.title}</h3>
                <p className="cl">{p.client}</p>
                <div className="res"><b>{p.result.big}</b><span>{p.result.label}</span></div>
              </div>
            </div>
          </Link>
        ))}
      </section>
      <div className="peek" aria-hidden="true">{t.peek}</div>
    </div>
  );
}
