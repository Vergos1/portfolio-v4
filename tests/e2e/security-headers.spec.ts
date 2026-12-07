import { BRIEF_API } from '@/constants';
import { test, expect, visit, visitorIp, waitForIdle } from './support/fixtures';

const EXPECTED: Record<string, string | RegExp> = {
  'strict-transport-security': /^max-age=\d{8,}; includeSubDomains$/,
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': /camera=\(\), microphone=\(\), geolocation=\(\)/,
  'cross-origin-opener-policy': 'same-origin',
  'x-frame-options': 'DENY',
};

const CSP_MUST = [
  "default-src 'self'", "script-src 'self' 'unsafe-inline'", "connect-src 'self'", "worker-src 'self' blob:",
  "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
];

test.describe('security headers', () => {
  test.skip(({ isMobile }) => isMobile, 'server responses do not depend on the viewport: checked once, in the desktop project');

  test('off Vercel the analytics stays out: no script, no request for it, nothing from another origin', async ({ page, baseURL }) => {
    const requested: string[] = [];
    page.on('request', r => requested.push(r.url()));
    for (const [locale, route] of [['uk', '/'], ['en', '/works']] as const) {
      await visit(page, locale, route);
      await waitForIdle(page);
      await expect(page.locator('script[src*="insights"]')).toHaveCount(0);
    }
    const foreign = requested.map(url => new URL(url)).filter(u => u.protocol.startsWith('http') && u.origin !== new URL(baseURL!).origin);
    expect(foreign.map(String), 'requests to other origins').toEqual([]);
    expect(requested.filter(url => url.includes('/_vercel/')), 'requests only Vercel can answer').toEqual([]);
  });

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
