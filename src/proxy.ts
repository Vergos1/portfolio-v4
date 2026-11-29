import { NextResponse, type NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from '@/i18n/routing';
import { PATHNAME_HEADER, caseSlugOf, routeOf, unroutedPath } from '@/config';
import { PROJECTS } from '@/content/projects';

const handleI18nRouting = createMiddleware(routing);
const CASE_SLUGS = new Set(PROJECTS.map(p => p.slug));
const OG_ROUTE = /\/opengraph-image(\/|$)/;

export default function proxy(request: NextRequest) {
  // a link preview picture is asked for by its own address (/uk/about/opengraph-image/og): no redirect, no rewrite
  if (OG_ROUTE.test(request.nextUrl.pathname)) return NextResponse.next();
  request.headers.set(PATHNAME_HEADER, request.nextUrl.pathname);
  const response = handleI18nRouting(request);
  if (!response.ok) return response;

  const internal = new URL(response.headers.get('x-middleware-rewrite') ?? request.url).pathname;
  const slug = caseSlugOf(routeOf(internal));
  if (slug === null || CASE_SLUGS.has(slug)) return response;

  const headers = new Headers(response.headers);
  headers.delete('x-middleware-next');
  return NextResponse.rewrite(new URL(unroutedPath(internal.split('/')[1]), request.url), { headers });
}

export const config = {
  matcher: [
    // every page address: all but API, Next.js internals and files with a dot (images, fonts, favicon, sitemap.xml)
    '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
    // and every English address, dots included: no file lives under /en, so /en/old-page.html gets the English 404
    '/en/:path*',
  ],
};
