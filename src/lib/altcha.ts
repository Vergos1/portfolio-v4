'use client';
import type { AltchaWidgetElement } from 'altcha';
import type { Configuration, Strings } from 'altcha/types';

let loader: Promise<unknown> | null = null;
export const loadAltcha = () => (loader ??= import('altcha'));

export function setAltchaStrings(language: string, strings: Partial<Strings>): void {
  const i18n = globalThis.$altcha.i18n;
  i18n.set(language, { ...i18n.get('en'), ...i18n.get(language), ...strings });
}

export const ALTCHA_CONFIGURATION: Partial<Configuration> = { hideLogo: true, hideFooter: true, humanInteractionSignature: false };

export function whenWidgetReady(w: AltchaWidgetElement): Promise<AltchaWidgetElement> {
  if (typeof w.getState === 'function') return Promise.resolve(w);
  return new Promise(resolve => w.addEventListener('load', () => resolve(w), { once: true }));
}

export function nextSettledState(w: AltchaWidgetElement): Promise<string> {
  return new Promise(resolve => {
    const on = (e: Event) => {
      const state = (e as CustomEvent<{ state: string }>).detail?.state;
      if (state && state !== 'verifying') { w.removeEventListener('statechange', on); resolve(state); }
    };
    w.addEventListener('statechange', on);
  });
}
