import { useSyncExternalStore } from 'react';
import { currentTheme, onThemeChange } from '@/lib';
import type { Theme } from '@/types';

export const useTheme = (): Theme => useSyncExternalStore(onThemeChange, currentTheme, () => 'light');
