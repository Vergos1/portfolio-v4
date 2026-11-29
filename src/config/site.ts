import type { NavItem, PressRoute } from '@/types';

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://yanchuk.dev').replace(/\/+$/, '');
export const SITE_HOST = new URL(SITE_URL).host;
export const SITE_NAME = { uk: 'Ігор Янчук', en: 'Ihor Yanchuk' } as const;
export const TIME_ZONE = 'Europe/Kyiv';

export const NAV: NavItem[] = [
  ['/', 'navHome', 'opt3'], ['/works', 'navWorks', ''], ['/about', 'navAbout', ''],
  ['/lab', 'navLab', 'opt4'], ['/cv', 'navCv', 'opt2'], ['/contact', 'navContact', 'hot'],
];

/*
 * Contacts: the one place for every address the site shows, links to or puts into JSON-LD (footer, /contact, the home
 * contact block, the CV, the privacy page, the 404 hint, schema.org Person).
 * All four are the owner's real accounts, as is the domain (SITE_URL).
 * To change one: edit it below (value = what the visitor sees and copies, href = where the link goes) and copy it into
 * the prototype (design/prototype/assets/content.js, CONTACTS). SAME_AS follows CONTACTS by itself.
 */
export const CONTACT_EMAIL = 'ihoryanchuk199@gmail.com';

export const CONTACTS = [
  { id: 'c-mail', label: 'Email', value: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` },
  { id: 'c-tg', label: 'Telegram', value: 't.me/vergos1', href: 'https://t.me/vergos1' },
  { id: 'c-dj', label: 'Djinni', value: 'djinni.co/q/c3755eacd5', href: 'https://djinni.co/q/c3755eacd5/' },
  { id: 'c-gh', label: 'GitHub', value: 'github.com/Vergos1', href: 'https://github.com/Vergos1' },
] as const;
export type ContactId = (typeof CONTACTS)[number]['id'];
export const contact = (id: ContactId) => CONTACTS.find(c => c.id === id)!;

/**
 * schema.org sameAs: profiles that are provably the owner's (every contact but the email). sameAs tells search engines
 * the profiles belong to this person, so a foreign account must never appear in CONTACTS.
 */
export const SAME_AS: readonly string[] = CONTACTS.filter(c => c.id !== 'c-mail').map(c => c.href);

export const STATIC_PATHS = ['/', '/works', '/about', '/contact', '/lab', '/cv', '/privacy'] as const;

export const PRESS_ROUTES: Record<string, PressRoute> = {
  '/': { kind: 'cover', folio: '', label: 'home' },
  '/works': { kind: 'page', folio: '03', label: 'works' },
  '/about': { kind: 'page', folio: '01', label: 'about' },
  '/contact': { kind: 'page', folio: '05', label: 'contact' },
  '/lab': { kind: 'page', folio: 'ЛАБ', folioKey: 'lab', label: 'lab' },
  '/cv': { kind: 'page', folio: 'CV', label: 'cv' },
  '/privacy': { kind: 'page', folio: '§', label: 'privacy' },
};
export const PRESS_404: PressRoute = { kind: '404', folio: '404', label: 'notFound' };
export const CV_ROUTE = '/cv';
