import type { Locale } from '@/i18n/routing';
import type { Project } from '@/types';
import { getTranslations } from 'next-intl/server';
import { CaseDid } from '../case-did';
import { CaseFooter } from '../case-footer';
import { CaseFront } from '../case-front';
import { CaseHead } from '../case-head';
import { CaseMotion } from '../case-motion';
import { CaseNda } from '../case-nda';
import { CaseNext } from '../case-next';
import { CaseProofs } from '../case-proofs';
import { CaseQuote } from '../case-quote';
import { CaseResults } from '../case-results';
import { CaseTask } from '../case-task';
import { CaseViewer } from '../case-viewer';
import { caseMedia, proofsOf, sectionNumbers } from '../case.shared';

export async function CaseView({ locale, p, nx, idx, total }: { locale: Locale; p: Project; nx: Project; idx: number; total: number }) {
  const t = await getTranslations('case');
  const media = caseMedia(p, t);
  const proofs = proofsOf(media);
  const no = sectionNumbers(p, media);
  const cover = media[0]?.kind === 'cover' ? { media: media[0], index: 0 } : undefined;
  return (
    <CaseViewer media={media} t={{ close: t('vClose'), prev: t('vPrev'), next: t('vNext'), of: t('vOf') }}
      tf={{ play: t('fPlay'), pause: t('fPause'), replay: t('fReplay'), seek: t('fSeek'), at: t.raw('fAt') as string, /* a template the player fills ({a}, {b}): raw, not formatted here */ full: t('fFull'),
        mute: t('fMute'), unmute: t('fUnmute'), loading: t('fLoading'), error: t('fError') }}>
      <CaseHead p={p} idx={idx} total={total} />
      <CaseFront p={p} cover={cover} />
      <CaseTask p={p} no={no.task} />
      <CaseDid p={p} no={no.did} />
      <CaseResults p={p} no={no.results} />
      {proofs.length > 0 && <CaseProofs proofs={proofs} no={no.proofs} lead={p.sLead} />}
      <CaseNda p={p} media={media} no={no.nda} />
      <CaseQuote p={p} />
      <CaseNext locale={locale} nx={nx} />
      <CaseFooter />
      <CaseMotion nextHref={`/works/${nx.slug}`} />
    </CaseViewer>
  );
}
