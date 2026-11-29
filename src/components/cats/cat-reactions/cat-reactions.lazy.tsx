'use client';
import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import { useMotionReady } from '@/hooks';

const Impl = dynamic(() => import('./cat-reactions').then(m => m.CatReactions), { ssr: false });

export function CatReactions(props: ComponentProps<typeof Impl>) {
  return useMotionReady() ? <Impl {...props} /> : null;
}
