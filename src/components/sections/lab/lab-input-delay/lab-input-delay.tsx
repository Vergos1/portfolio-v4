import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import { LAB_INPUT_DELAY as C, LAB_NUMBER_LOCALE } from '@/constants';
import { LabZoneRuler } from '../lab-zone-ruler';

export async function LabInputDelay({ locale }: { locale: Locale }) {
  const t = await getTranslations('lab');
  const tag = LAB_NUMBER_LOCALE[locale];
  const nf = new Intl.NumberFormat(tag);
  const ms = new Intl.NumberFormat(tag, { style: 'unit', unit: 'millisecond', unitDisplay: 'short', useGrouping: false });
  const foot = <p className="rfoot">{t('d9rFoot')}</p>;
  return (
    <article className="demo s5" id="d9" aria-labelledby="d9h" data-orders="0" data-dups="0" data-worst="0">
      <header className="dh">
        <div className="dn" aria-hidden="true">9</div><h2 id="d9h">{t('d9t')}</h2><div className="stack">Event Timing API, scheduler.yield</div>
        <div className="act"><button className="rs" type="button" id="d9b">{t('d9b')}</button></div>
      </header>
      <p className="why">{t('d9w')}</p>
      <div className="stage">
        <div className="sbar" role="group" aria-label={t('d9bar')}>
          <button type="button" aria-pressed="true" data-mode="work">{t('d9s1')}</button>
          <button type="button" aria-pressed="false" data-mode="feedback">{t('d9s2')}</button>
        </div>
        <div className="ord"><button type="button" className="btn obtn"><span>{t('d9btn')}</span><span aria-hidden="true">{t('d9busy')}</span></button></div>
        <p className="note9">{t('d9note')}</p>
        <div className="rwin">
          <div className="rhang">
            <div className="strip">
              <span className="tape" aria-hidden="true" />
              <div className="paper">
                <p className="rh">{t('d9rHead')}</p>
                <p className="rap" hidden>{t('d9rApprox')}</p>
                <div className="rbody">
                  <ol className="rlines" />
                  <div className="rtail">
                    <div className="rv rv0"><p className="rempty">{t('d9rEmpty')}</p>{foot}</div>
                    <div className="rv rv1" aria-hidden="true">
                      <div className="rtot">
                        <p className="rord">{t('d9rOrders', { n: 0, dups: 0 })}</p>
                        <p className="rwst">{t('d9rWorst', { ms: 0 })}</p>
                        <p className="rwn">{t('d9rWorstNote')}</p>
                      </div>
                      {foot}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <ul className="legend" aria-hidden="true">
          <li><i className="w" /><span>{t('d9rLegendWait')}</span></li>
          <li><i className="h" /><span>{t('d9rLegendWork')}</span></li>
          <li><i className="p" /><span>{t('d9rLegendPaint')}</span></li>
        </ul>
        <LabZoneRuler
          label={t('d9rulerLabel')} caption={t('zRuler')} step={5}
          max={C.SCALE} good={C.GOOD} poor={C.POOR} fmt={(v, end) => (end ? ms : nf).format(v)}
        />
        <span className="hint">{t('d9h2')}</span>
      </div>
      <p className="live" role="status" aria-live="polite" />
    </article>
  );
}
