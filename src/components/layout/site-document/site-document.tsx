import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { GA_ID } from '@/constants';
import { Consent } from '../consent';
import type { Locale } from '@/i18n/routing';
import { ClientMessages } from '@/i18n/client-messages';
import { fontVars } from '@/config/fonts';
import { CATS_BOOT_SCRIPT, THEME_BOOT_SCRIPT, TOAST_BOX_ID } from '@/constants';
import { CatReactions } from '@/components/cats';
import { InlineScript } from '@/components/ui';
import { Footer } from '../footer';
import { Header } from '../header';
import { InPageJumps } from '../in-page-jumps';
import { Press } from '../press';
import { SiteRuntime } from '../site-runtime';
import { SpeedStamp } from '../speed-stamp';

// only Vercel serves the analytics script: anywhere else it is a 404, and in development a script the CSP blocks
const HAS_ANALYTICS = process.env.VERCEL === '1' && process.env.NODE_ENV === 'production';
// previews and local runs stay out of the Google statistics
const GOOGLE_ID = process.env.NEXT_PUBLIC_GA_ID || (HAS_ANALYTICS && process.env.VERCEL_ENV === 'production' ? GA_ID : '');

export function SiteDocument({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <html lang={locale} className={fontVars} suppressHydrationWarning>
      {/* the App Router's own <head>: the rule is for the Pages Router and only exempts files under app/ */}
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <InlineScript html={THEME_BOOT_SCRIPT} />
        <InlineScript html={CATS_BOOT_SCRIPT} />
      </head>
      <body>
        {/* first in <body>: the press boot script mounts its overlay before anything paints */}
        <Press locale={locale} />
        <ClientMessages namespaces={['common']}>
          <InPageJumps />
          <SiteRuntime />
          <CatReactions />
          <div className="frame">
            <Header />
            {children}
            <Footer stamp={<SpeedStamp locale={locale} />} />
          </div>
          {/* the toasts' live region, empty until the first toast (lib/cats): screen readers announce only a region they
              already know, so it is here from the start (WCAG 4.1.3) */}
          <div className="toastbox" id={TOAST_BOX_ID} role="status" aria-live="polite" />
          <Consent gaId={GOOGLE_ID} />
        </ClientMessages>
        {HAS_ANALYTICS && <Analytics />}
      </body>
    </html>
  );
}
