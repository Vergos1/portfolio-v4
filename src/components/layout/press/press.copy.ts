import type { Locale } from '@/i18n/routing';
import type { PressCopy, PressProof, PressRoute } from '@/types';
import { getTranslations } from 'next-intl/server';
import { PRESS_404, PRESS_ROUTES } from '@/config';
import { projectsFor } from '@/content/projects';

const pad = (v: number) => String(v).padStart(2, '0');

export async function pressCopy(locale: Locale): Promise<PressCopy> {
  const t = await getTranslations({ locale, namespace: 'press' });
  const common = await getTranslations({ locale, namespace: 'common' });
  const proof = (r: PressRoute): PressProof => ({ kind: r.kind, folio: r.folioKey ? t(`folios.${r.folioKey}`) : r.folio, label: t(`labels.${r.label}`) });
  const routes: Record<string, PressProof> = Object.fromEntries(Object.entries(PRESS_ROUTES).map(([route, r]) => [route, proof(r)]));
  routes[common('nav404Href')] = proof(PRESS_404);
  const projects = projectsFor(locale);
  const cases = Object.fromEntries(projects.map((p, i): [string, PressProof] => [p.slug, { kind: 'case', folio: `${pad(i + 1)}/${pad(projects.length)}`, label: p.title }]));
  return {
    strings: {
      printing: t('printing'), still: t('still'), loading: t.raw('loading') as string, loadingPage: t('loadingPage'),
      cat: common('loading'), home: t('labels.home'),
    },
    routes, cases,
  };
}
