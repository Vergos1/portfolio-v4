import type { Locale } from '@/i18n/routing';
import type { Project } from '@/types';
import { projectsFor } from './projects';

const BASE = 'tesma';
export const CASE_FIXTURE_MEDIA = [0, 1, 2, 3, 4, 5, 6] as const;
export const CASE_FIXTURE_TEXT = ['short', 'long'] as const;
type Text = (typeof CASE_FIXTURE_TEXT)[number];
/** No live case has a client quote yet, so the templates bring a sample one to keep the quote block rendered and
    tested (the same in the prototype's case.html preview). Never shown outside the e2e server. */
const SAMPLE_QUOTE: Record<Locale, NonNullable<Project['quote']>> = {
  uk: { text: 'Питання «а мені який розмір?» в директ зникли майже повністю. Менеджерка тепер займається замовленнями, а не консультаціями.', who: 'Ірина Ткач, засновниця «Тесьми»' },
  en: { text: 'The “which size am I?” DMs have almost disappeared. Our manager now handles orders instead of consultations.', who: 'Iryna Tkach, founder of Tesma' },
};

export const CASE_FIXTURE_IDS = CASE_FIXTURE_MEDIA.flatMap(n => [`m${n}`, ...CASE_FIXTURE_TEXT.map(t => `m${n}-${t}`)]);

export function caseFixture(locale: Locale, id: string): { p: Project; nx: Project; idx: number; total: number } | null {
  const m = /^m(\d)(?:-(short|long))?$/.exec(id);
  if (!m || Number(m[1]) > 6) return null;
  const projects = projectsFor(locale);
  const idx = projects.findIndex(x => x.slug === BASE), base = projects[idx], nx = projects[(idx + 1) % projects.length];
  const film = projects.find(x => x.film)?.film;
  const n = Number(m[1]), text = m[2] as Text | undefined, pool = [...base.shots, ...nx.shots];
  const p: Project = {
    ...base,
    cover: n ? base.cover : '',
    film: n >= 4 ? film : undefined,
    shots: pool.slice(0, n >= 4 ? n - 2 : Math.max(0, n - 1)),
  };
  if (text === 'short') Object.assign(p, { task: base.task.split(/(?<=\.) /)[0], did: base.did.slice(0, 2), result2: null, quote: null });
  if (text === 'long') Object.assign(p, { task: `${base.task} ${nx.task}`, did: [...base.did, ...nx.did] });
  if (text !== 'short') p.quote = base.quote ?? nx.quote ?? SAMPLE_QUOTE[locale];
  return { p, nx, idx, total: projects.length };
}
