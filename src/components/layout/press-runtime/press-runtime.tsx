'use client';
import { useLayoutEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { Locale } from '@/i18n/routing';
import type { PressCopy } from '@/types';
import { getPathname } from '@/i18n/navigation';
import { installPress, pressCommit } from '@/lib';

type Props = { locale: Locale; copy: Record<string, PressCopy>; host: string; timeZone: string };

export function PressRuntime({ locale, copy, host, timeZone }: Props) {
  const router = useRouter();
  const pathname = usePathname();

  useLayoutEffect(() => installPress({
    push: (href, opts) => router.push(href, opts),
    prefetch: href => router.prefetch(href),
    localize: href => getPathname({ href, locale }),
    copy, host, timeZone,
  }), [router, locale, copy, host, timeZone]);

  useLayoutEffect(() => { pressCommit(pathname, locale); }, [pathname, locale]);

  return null;
}
