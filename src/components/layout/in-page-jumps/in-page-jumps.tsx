'use client';
/* In-page links (#main, #form, «Нагору»…) jump through lib/jump from hydration on: not part of the lazy SiteRuntime, so
   «До змісту» moves keyboard focus to the content even when pressed before the motion code is in (lib/jump is tiny and
   reads Lenis only if it is already running). Renders nothing. */
import { useEffect } from 'react';
import { bindInPageJumps } from '@/lib';

export function InPageJumps() {
  useEffect(() => bindInPageJumps(), []);
  return null;
}
