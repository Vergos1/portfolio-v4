'use client';
import { CONSENT_KEY } from '@/constants';

type Gtag = (...args: unknown[]) => void;
type GaWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag } & Record<string, unknown>;
const ga = () => window as unknown as GaWindow;

export function consentChoice(): 'yes' | 'no' | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'yes' || v === 'no' ? v : null;
  } catch { return null; }
}

export function saveConsent(value: 'yes' | 'no') {
  try { localStorage.setItem(CONSENT_KEY, value); } catch { /* storage blocked: asked again next time */ }
}

export function startAnalytics(id: string) {
  const w = ga();
  w[`ga-disable-${id}`] = false;
  if (w.gtag) return;
  const layer = (w.dataLayer ??= []);
  // gtag.js reads the arguments object itself, not an array: this is Google's own snippet
  // eslint-disable-next-line prefer-rest-params
  w.gtag = function gtag() { layer.push(arguments); };
  w.gtag('js', new Date());
  w.gtag('config', id, { allow_google_signals: false });
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** Consent taken back: nothing more is sent and Google's cookies go. */
export function stopAnalytics(id: string) {
  ga()[`ga-disable-${id}`] = true;
  const domains = ['', location.hostname, `.${location.hostname.split('.').slice(-2).join('.')}`];
  for (const name of document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => n.startsWith('_ga'))) {
    for (const domain of domains) document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=${domain}` : ''}`;
  }
}

/** One event. Without consent it goes nowhere and is not kept. Never the visitor's name, contact or text. */
export function track(event: string, params: Record<string, string> = {}) {
  if (consentChoice() === 'yes') ga().gtag?.('event', event, params);
}
