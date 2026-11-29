import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/config';

/**
 * Every crawler is welcome on the live site, search and AI answer engines alike (OAI-SearchBot, PerplexityBot,
 * Claude-SearchBot read the same robots.txt). A Vercel preview deployment keeps crawlers out: its pages would be
 * duplicates of the live ones on another host.
 */
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV === 'preview') return { rules: { userAgent: '*', disallow: '/' } };
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${SITE_URL}/sitemap.xml` };
}
