import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { LAB_LAYOUT_SHIFT as C, LAB_NUMBER_LOCALE } from '@/constants';
import { LabZoneRuler } from '../lab-zone-ruler';

export async function LabLayoutShift({ locale }: { locale: Locale }) {
  const t = await getTranslations('lab');
  const nf = new Intl.NumberFormat(LAB_NUMBER_LOCALE[locale]);
  return (
    <article className="demo s7" id="d8" aria-labelledby="d8h" data-run-state="idle">
      <header className="dh">
        <div className="dn" aria-hidden="true">8</div><h2 id="d8h">{t('d8t')}</h2><div className="stack">Layout Instability API, iframe</div>
        <div className="act"><button className="rs sw2" type="button" id="d8b"><span>{t('d8b')}</span><span aria-hidden="true">{t('d8b2')}</span></button></div>
      </header>
      <p className="why">{t('d8w')}</p>
      <div className="stage">
        <div className="sbar" role="group" aria-label={t('d8bar')}>
          <button type="button" aria-pressed="true" data-mode="usual">{t('d8s1')}</button>
          <button type="button" aria-pressed="false" data-mode="reserve">{t('d8s2')}</button>
        </div>
        <div className="phone">
          <span className="tape l" aria-hidden="true" /><span className="tape r" aria-hidden="true" />
          <div className="vp">
            <div className="screen" />
            <p className="idle">{t('d8idle')}</p>
            <button type="button" className="tapl" aria-label={t('d8tap')} aria-describedby="d8tapHelp" />
            <div className="marks" aria-hidden="true" />
          </div>
          <span className="sr" id="d8tapHelp">{t('d8tapHelp')}</span>
        </div>
        <div className="col">
          <div className="score" data-cls="" data-result="">
            <p className="cap8">{t('d8cap')}</p>
            <div className="num"><b className="v">—</b><span className="vd" /></div>
            <p className="vpn">{t('d8vp', { w: C.VW, h: C.VH })}</p>
          </div>
          <LabZoneRuler
            label={t('d8rulerLabel')} caption={t('zRuler')} step={10}
            max={C.RULER_MAX} good={C.GOOD} poor={C.POOR} fmt={v => nf.format(v)}
          />
          <div className="notes" />
          <p className="fair">{t('d8fair')}</p>
        </div>
        <span className="hint">{t('d8h2')}</span>
      </div>
      <p className="live" role="status" aria-live="polite" />
    </article>
  );
}
