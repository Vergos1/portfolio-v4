import type { Locale } from '@/i18n/routing';
import { routing } from '@/i18n/routing';
import { SITE_HOST, TIME_ZONE } from '@/config';
import { pressBootScript } from '@/constants/press-boot';
import { InlineScript } from '@/components/ui';
import { PressRuntime } from '../press-runtime';
import { pressCopy } from './press.copy';
import './press.css';

export async function Press({ locale }: { locale: Locale }) {
  const copy = Object.fromEntries(await Promise.all(routing.locales.map(async l => [l, await pressCopy(l)] as const)));
  return (
    <>
      <InlineScript html={pressBootScript(locale, SITE_HOST)} />
      <PressRuntime locale={locale} copy={copy} host={SITE_HOST} timeZone={TIME_ZONE} />
    </>
  );
}
