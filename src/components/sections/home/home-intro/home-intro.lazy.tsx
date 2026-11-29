'use client';
import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import { useMotionReady } from '@/hooks';

const Impl = dynamic(() => import('./home-intro').then(m => m.HomeIntro), { ssr: false });

export function HomeIntro(props: ComponentProps<typeof Impl>) {
  return useMotionReady() ? <Impl {...props} /> : null;
}
