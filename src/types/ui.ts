import type { ReactNode } from 'react';

export type Chip = { label: ReactNode; years?: ReactNode; tone?: 'o' | 'l' | '' };
export type Toast = { img?: string; text: string; ms?: number };
export type NavItem = [href: string, key: string, cls: string];
export type Theme = 'light' | 'dark';
