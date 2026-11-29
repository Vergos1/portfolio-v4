import { getTranslations } from 'next-intl/server';
import { LAB_BUS_LANE as C } from '@/constants';

export async function LabBusLane() {
  const t = await getTranslations('lab');
  const stencil = t('d10stencil');
  return (
    <article className="demo s12" id="d10" aria-labelledby="d10h" data-widgets="0" data-stopped="false">
      <span className="tape r" aria-hidden="true" />
      <header className="dh">
        <div className="dn" aria-hidden="true">10</div><h2 id="d10h">{t('d10t')}</h2><div className="stack">WAAPI, GSAP, Canvas 2D</div>
        <div className="act">
          <button className="rs" type="button" id="d10b">{t('d10b')}</button>
          <button className="rs" type="button" id="d10c" aria-pressed="false">{t('d10c')}</button>
        </div>
      </header>
      <p className="why">{t('d10w')}</p>
      <div className="stage">
        <p className="dummy">{t('d10dummy')}</p>
        <div className="shoulder">
          {C.WIDGETS.map((_, i) => <div className="slot" key={i} />)}
          <div className="slot clr"><button className="rs" type="button" id="d10clear" hidden>{t('d10clear')}</button></div>
        </div>
        <div className="road" role="img" aria-label={t('d10stage')}>
          <div className="lane l1">
            <span className="ll">{t('d10l1')}</span>
            <span className="dymo car" aria-hidden="true"><span className="w">GSAP: TRANSFORM</span><span className="n">GSAP</span></span>
            <span className="metro js" aria-hidden="true"><span>{t('d10rm1')}</span><i><b /></i></span>
          </div>
          <div className="divider" />
          <div className="lane l2">
            <span className="stencil" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <span key={i}>{stencil}</span>)}</span>
            <span className="ll">{t('d10l2')}</span>
            <span className="dymo l car" aria-hidden="true"><span className="w">CSS: TRANSFORM</span><span className="n">CSS</span></span>
            <span className="metro css" aria-hidden="true"><span>{t('d10rm2')}</span><i><b /></i></span>
          </div>
        </div>
        <div className="meter">
          <div className="graph"><canvas aria-hidden="true" /><p className="mcap">{t('d10meterCap')}</p></div>
          <div className="rd">
            <div className="readout">
              <p className="fps"><b>—</b><span>{t('d10fps', { n: 5 })}</span></p>
              <p className="rl10" data-k="long">{t('d10long', { ms: '—' })}</p>
              <p className="rl10" data-k="loaf">{t('d10loaf', { ms: '—' })}</p>
              <p className="rl10 nb" data-k="base">{t('d10base', { n: 60 })}</p>
            </div>
            <p className="mnote">{t('d10meterNote')}</p>
          </div>
        </div>
        <p className="gsap">{t('d10gsap')}</p>
        <span className="hint">{t('d10h2')}</span>
        <span className="scrollchip" hidden>{t('d10scroll')}</span>
      </div>
      <p className="live" role="status" aria-live="polite" />
    </article>
  );
}
