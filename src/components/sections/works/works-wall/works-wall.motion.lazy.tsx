'use client';
import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import { useMotionReady } from '@/hooks';

const Impl = dynamic(() => import('./works-wall.motion').then(m => m.WorksWallMotion), { ssr: false });

export function WorksWallMotion(props: ComponentProps<typeof Impl>) {
  return useMotionReady() ? <Impl {...props} /> : null;
}
