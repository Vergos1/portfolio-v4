export * from './site';
export * from './metadata';
export * from './routes';
// fonts are NOT re-exported: next/font only works inside the render tree (robots.ts / sitemap.ts import this barrel).
// Import them directly: import { fontVars } from '@/config/fonts';
