'use client';
import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import { useMotionReady } from '@/hooks';

const Impl = dynamic(() => import('./privacy-motion').then(m => m.PrivacyMotion), { ssr: false });

export function PrivacyMotion(props: ComponentProps<typeof Impl>) {
  return useMotionReady() ? <Impl {...props} /> : null;
}
