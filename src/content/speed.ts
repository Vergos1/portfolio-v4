/* The footer's speed stamp (components/layout/speed-stamp). Real numbers only: `npm run speed` rewrites this file from
   PageSpeed Insights (mobile) for SITE_URL once the site is public. Until then it holds the median of three local
   Lighthouse 12 mobile runs of / on a production build (docs/audit/performance.md, section 7), labelled as such.
   The stamp stays hidden below SPEED_STAMP_MIN. */
import type { SpeedReport } from '@/types';

export const SPEED: SpeedReport = {
  score: 73,
  lcp: 4.6,
  measured: '2026-11-20',
  source: 'local',
  url: 'https://pagespeed.web.dev/analysis?url=https%3A%2F%2Fyanchuk.dev&form_factor=mobile',
};
