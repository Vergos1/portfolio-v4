'use client';
import { useEffect, type RefObject } from 'react';
import { attachPreview } from '@/lib';

export function useCoverVideo(ref: RefObject<HTMLVideoElement | null>, host: string) {
  useEffect(() => {
    const v = ref.current, card = v?.closest<HTMLElement>(host);
    if (!v || !card) return;
    return attachPreview(v, card);
  }, [ref, host]);
}
