import Image from 'next/image';
import type { Locale } from '@/i18n/routing';
import { getTranslations } from 'next-intl/server';
import { IMG_W, IMG_H } from '@/constants';
import { projectsFor } from '@/content/projects';
import { Cut } from '@/components/ui';
import { FLIP_START, flipOrder, type FlipTile } from '../lab.shared';
import { LabLayoutShift } from '../lab-layout-shift';
import { LabInputDelay } from '../lab-input-delay';
import { LabBusLane } from '../lab-bus-lane';

export async function LabDemoGrid({ locale }: { locale: Locale }) {
  const t = await getTranslations('lab');
  const tc = await getTranslations('common');
  const P = projectsFor(locale);
  const typeLabel = (k: string) => (tc.raw('types') as Record<string, string>)[k] ?? k;
  const tileOf = (p: (typeof P)[number]): FlipTile => ({ year: p.year, type: p.type, name: p.title });
  const byStart = flipOrder(locale)[FLIP_START];
  const tiles = [...P].sort((a, b) => byStart(tileOf(a), tileOf(b)));
  const page = (p: (typeof P)[number]) => (<>
    <Image src={p.cover} width={IMG_W} height={IMG_H} alt="" sizes="(max-width: 600px) 46vw, 260px" /><b>{p.title}</b><small>{typeLabel(p.type)} / {p.year}</small>
  </>);
  const ps = P.slice(0, 8);
  const zerno = P.find(p => p.slug === 'zerno')?.cover ?? P[0].cover;
  return (
    <section className="demos" aria-label={t('demosLabel')}>

        <article className="demo s7" id="d1" aria-labelledby="d1h">
          <span className="tape l" aria-hidden="true" />
          <header className="dh"><div className="dn" aria-hidden="true">1</div><h2 id="d1h">{t('d1t')}</h2><div className="stack">GSAP, quickTo, pointer events</div><div className="act"><button className="rs" type="button">{t('d1b')}</button></div></header>
          <p className="why">{t('d1w')}</p>
          <div className="stage"><Cut as="div" className="runaway" text={t('d1p')} seed={7} tilt={9} plain /><span className="hint">{t('d1h2')}</span></div>
        </article>

        <article className="demo s5" id="d2" aria-labelledby="d2h">
          <header className="dh"><div className="dn" aria-hidden="true">2</div><h2 id="d2h">{t('d2t')}</h2><div className="stack">Matter.js, DOM elements</div><div className="act"><button className="rs addcat" type="button">{t('d2c')}</button><button className="rs" type="button" id="d2clear">{t('d2b')}</button></div></header>
          <p className="why">{t('d2w')}</p>
          <div className="stage" aria-label={t('d2stage')} role="img"><span className="hint">{t('d2h2')}</span></div>
        </article>

        <article className="demo s5" id="d3" aria-labelledby="d3h">
          <span className="tape r" aria-hidden="true" />
          <header className="dh"><div className="dn" aria-hidden="true">3</div><h2 id="d3h">{t('d3t')}</h2><div className="stack">Canvas 2D, getImageData</div><div className="act"><button className="rs" type="button" aria-pressed="false">{t('d3b')}</button></div></header>
          <p className="why">{t('d3w')}</p>
          <div className="stage"><canvas aria-hidden="true" /><span className="hint">{t('d3h2')}</span></div>
        </article>

        <article className="demo s7" id="d4" aria-labelledby="d4h">
          <header className="dh"><div className="dn" aria-hidden="true">4</div><h2 id="d4h">{t('d4t')}</h2><div className="stack">GSAP Flip</div><div className="act"><button className="rs" type="button" data-sort="shuffle">{t('d4b')}</button></div></header>
          <p className="why">{t('d4w')}</p>
          <div className="bar" role="group" aria-label={t('d4bar')}>
            <button type="button" data-sort="year" aria-pressed={FLIP_START === 'year'}>{t('d4s1')}</button>
            <button type="button" data-sort="type" aria-pressed={FLIP_START === 'type'}>{t('d4s2')}</button>
            <button type="button" data-sort="name" aria-pressed={FLIP_START === 'name'}>{t('d4s3')}</button>
            <button type="button" data-dense="" aria-pressed="false">{t('d4s4')}</button>
          </div>
          <div className="stage"><div className="fgrid" id="fgrid">
            {tiles.map(p => (
              <div className="ft" key={p.slug} data-year={p.year} data-type={p.type} data-name={p.title}>
                <Image src={p.cover} width={IMG_W} height={IMG_H} alt="" sizes="(max-width: 900px) 50vw, 260px" /><b>{p.title}</b><span>{p.year}</span><i>{typeLabel(p.type)}</i>
              </div>
            ))}
          </div></div>
        </article>

        <article className="demo s12" id="d5" aria-labelledby="d5h">
          <header className="dh"><div className="dn" aria-hidden="true">5</div><h2 id="d5h">{t('d5t')}</h2><div className="stack">Variable font, wght 200–900</div><div className="act"><button className="rs" type="button">{t('d5b')}</button></div></header>
          <p className="why">{t('d5w')}</p>
          <div className="stage">
            <div className="mag" id="mag" aria-hidden="true">{[...t('d5p')].map((ch, i) => <span key={i}>{ch}</span>)}</div>
            <span className="sr">{t('d5p')}</span><span className="hint">{t('d5h2')}</span>
          </div>
        </article>

        {/* demos 6 and 7 share a row: it is pinned as one while demo 6 turns its pages */}
        <div className="drow" id="d67">
        <article className="demo" id="d6" aria-labelledby="d6h">
          <span className="tape" aria-hidden="true" />
          <header className="dh"><div className="dn" aria-hidden="true">6</div><h2 id="d6h">{t('d6t')}</h2><div className="stack">ScrollTrigger, scrub, 3D CSS</div><div className="act"><span className="mono">{t('d6b')}</span></div></header>
          <p className="why">{t('d6w')}</p>
          <div className="stage">
            <div className="mini" id="mini">
              <div className="base">{page(ps[0])}</div>
              <div className="base" style={{ left: '50%' }}>{page(ps[7])}</div>
              {[0, 1, 2].map(i => (
                <div className="lf" key={i} style={{ zIndex: 10 - i }}>
                  <div className="fc">{page(ps[2 * i + 1])}</div>
                  <div className="fc bk">{page(ps[2 * i + 2])}</div>
                </div>
              ))}
            </div>
            <span className="pgno" id="pgno">1/4</span>
          </div>
        </article>

        <article className="demo" id="d7" aria-labelledby="d7h">
          <header className="dh"><div className="dn" aria-hidden="true">7</div><h2 id="d7h">{t('d7t')}</h2><div className="stack">WebGL, GLSL</div><div className="act"><button className="rs" type="button">{t('d7b')}</button></div></header>
          <p className="why">{t('d7w')}</p>
          <div className="stage">
            <canvas aria-hidden="true" />
            {/* eslint-disable-next-line @next/next/no-img-element -- no-WebGL fallback, swapped to the current texture */}
            <img className="fallback" src={zerno} alt={t('d7alt')} loading="lazy" />
            <span className="hint">{t('d7h2')}</span>
          </div>
        </article>
        </div>

        <LabLayoutShift locale={locale} />
        <LabInputDelay locale={locale} />
        <LabBusLane />

      </section>
  );
}
