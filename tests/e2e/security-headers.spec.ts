/* Security headers (next.config.ts, docs/audit/security.md S1, S2, S6): the same set on every kind of response a visitor
   or a scanner can get, pages, a 404, the brief API, a link preview, a public file and a Next.js chunk, and never
   X-Powered-By. Whether the CSP breaks anything is checked by every other spec: the `page` fixture fails a test on
   console errors, and Chrome reports each CSP violation as one. */
import { BRIEF_API } from '@/constants';
import { test, expect, visitorIp } from './support/fixtures';

const EXPECTED: Record<string, string | RegExp> = {
  'strict-transport-security': /^max-age=\d{8,}; includeSubDomains$/,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': /camera=\(\), microphone=\(\), geolocation=\(\)/,
  'cross-origin-opener-policy': 'same-origin',
  'x-frame-options': 'DENY',
};

/** The CSP directives that keep the site to itself; 'unsafe-eval' belongs to `next dev` only. */
const CSP_MUST = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "connect-src 'self'", "worker-src 'self' blob:",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
];

test.describe('security headers', () => {
  test.skip(({ isMobile }) => isMobile, 'server responses do not depend on the viewport: checked once, in the desktop project');

  test('every kind of response carries them, none says X-Powered-By', async ({ request }) => {
    const home = await (await request.get('/')).text();
    const chunk = /\/_next\/static\/[^"']+\.js/.exec(home)?.[0];
    expect(chunk, 'a Next.js chunk on the home page').toBeTruthy();
    const targets: [string, Record<string, string>?][] = [
      ['/'], ['/en/works'], ['/nope'], ['/uk/opengraph-image/og'], ['/robots.txt'], ['/favicon.ico'], [chunk!],
      [BRIEF_API.challenge, { 'x-forwarded-for': visitorIp() }],
    ];
    for (const [url, headers] of targets) {
      const response = await request.get(url, { headers, maxRedirects: 0 });
      const got = response.headers();
      expect(response.status(), `${url}: answered`).toBeLessThan(600);
      for (const [name, want] of Object.entries(EXPECTED)) {
        if (typeof want === 'string') expect(got[name], `${url}: ${name}`).toBe(want);
        else expect(got[name], `${url}: ${name}`).toMatch(want);
      }
      const csp = got['content-security-policy'] ?? '';
      for (const d of CSP_MUST) expect(csp, `${url}: CSP has ${d}`).toContain(d);
      expect(csp, `${url}: no eval in production`).not.toContain('unsafe-eval');
      expect(got['x-powered-by'], `${url}: X-Powered-By`).toBeUndefined();
    }
  });
});
