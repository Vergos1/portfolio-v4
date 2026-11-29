import { FILM_H, FILM_W, IMG_H, IMG_W } from '@/constants';
import type { CaseMedia, Project } from '@/types';

export const pad = (v: number) => String(v).padStart(2, '0');
export const TAPES = ['', ' r', ' l'];

type T = (key: string, values?: Record<string, string | number>) => string;

export function caseMedia(p: Project, t: T): CaseMedia[] {
  const items: CaseMedia[] = [];
  if (p.cover) items.push({ kind: 'cover', src: p.cover, w: IMG_W, h: IMG_H, alt: `${p.title}: ${p.client}`, caption: `${p.title}: ${t('capCover')}`, open: t('openCover') });
  if (p.film) items.push({ kind: 'film', src: p.film.poster, w: FILM_W, h: FILM_H, film: p.film, alt: `${p.title}: ${t('filmAlt')}`, caption: `${p.title}: ${t('capFilm')}`, open: t('openFilm') });
  p.shots.forEach((s, i) => {
    const at = { n: i + 1, m: p.shots.length };
    items.push({ kind: 'shot', src: s, w: IMG_W, h: IMG_H, n: i + 1, alt: `${p.title}: ${t('shot').toLowerCase()} ${i + 1}`, caption: `${p.title}: ${t('capShot', at)}`, open: t('openShot', at) });
  });
  if (p.nda) items.push({ kind: 'nda', src: p.nda, w: IMG_W, h: IMG_H, alt: `${p.title}: ${t('nNda').toLowerCase()}`, caption: `${p.title}: ${t('nNda').toLowerCase()}`, open: t('openNda') });
  return items;
}

export const proofsOf = (media: CaseMedia[]) => media.map((m, i) => ({ m, i })).filter(({ m }) => m.kind === 'film' || m.kind === 'shot');

/**
 * Columns (of 12) a print of the collage spans above 1000 px, by the count of prints and its place (case.css draws the
 * same): it gives each print's `sizes`. 1: 7; 2: 6 + 6; 3: 7 + 5 + 5; 4: 7, 5, 5, 7; more: 7, 5, then 4 each.
 */
export function proofSpan(count: number, k: number): number {
  if (count === 1) return 7;
  if (count === 2) return 6;
  if (count === 3) return k === 0 ? 7 : 5;
  if (count === 4) return [7, 5, 5, 7][k];
  return k === 0 ? 7 : k === 1 ? 5 : 4;
}

export function sectionNumbers(p: Project, media: CaseMedia[]) {
  const keys = ['task', 'did', 'results', ...(proofsOf(media).length ? ['proofs'] : []), ...(p.nda ? ['nda'] : [])];
  return Object.fromEntries(keys.map((k, i) => [k, pad(i + 1)])) as Record<'task' | 'did' | 'results' | 'proofs' | 'nda', string>;
}
