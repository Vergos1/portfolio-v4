'use client';
import dynamic from 'next/dynamic';
import type { ComponentProps } from 'react';
import { useMotionReady } from '@/hooks';

const Impl = dynamic(() => import('./contact-motion').then(m => m.ContactMotion), { ssr: false });

export function ContactMotion(props: ComponentProps<typeof Impl>) {
  return useMotionReady() ? <Impl {...props} /> : null;
}
