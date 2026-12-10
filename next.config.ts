import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const isDev = process.env.NODE_ENV === 'development';

/**
 * Content Security Policy without nonces (node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md,
 * «Without Nonces»): every page is prerendered and served from the CDN, and a nonce would make all of them dynamic.
 * Checked in Chrome with zero violations on every page (docs/audit/security.md, S2):
 * - script-src 'unsafe-inline': the build-time boot scripts (theme, cats, the press) and Next.js's RSC payload scripts;
 *   'unsafe-eval' only in `next dev`, where React uses eval for its error stacks;
 * - style-src 'unsafe-inline': React style attributes, the ALTCHA widget's own <style>, the srcdoc frame of lab demo 8;
 * - worker-src blob:: the ALTCHA proof of work runs in workers made from a Blob;
 * - img-src data: blob:: inline SVG data and next/image placeholders.
 * The only other origins are Google Analytics' (its published CSP list), and nothing is asked of them before consent;
 * fonts are next/font/local, media and the ALTCHA challenge come from this site.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://*.googletagmanager.com${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.google-analytics.com https://*.googletagmanager.com",
  "font-src 'self'",
  "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
  "media-src 'self'",
  "worker-src 'self' blob:",
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const SECURITY_HEADERS = [
  // preload only once every subdomain of the real domain serves HTTPS; browsers ignore HSTS on http://localhost
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  // not no-referrer: the brief's origin check falls back to the Referer of same-origin requests (src/server/request-guard.ts)
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // the copy buttons need clipboard-write, which stays allowed for the site itself by default
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' }, // no browsing-topics: Chrome is retiring the Topics API and newer versions log it as unrecognized
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  // older browsers; newer ones follow frame-ancestors in the CSP
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: CSP },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    // 75 for photos; 90 for case prints and screens, whose small interface text smears at 75 (src/constants IMG_Q_SHOT)
    qualities: [75, 90],
  },
  experimental: {
    // src/app/global-not-found.tsx: the one 404 page, rendered on the server with HTTP 404 for every address no route
    // answers. A notFound() thrown inside [locale] would only be drawn in the browser (Next.js sends an empty
    // <html id="__next_error__"> shell), and the root layout lives in the dynamic [locale] segment, so there is no
    // app/not-found.tsx to fall back on. Experimental in Next.js 16: re-check on upgrades (tests/e2e/routes-seo.spec.ts).
    globalNotFound: true,
  },
};

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
export default withNextIntl(nextConfig);
