'use client';
import { useEffect, useLayoutEffect } from 'react';
import { useTranslations } from 'next-intl';
import { followSystemTheme, restoreTheme, setTheme } from '@/lib';
import { useTheme } from '@/hooks';
import { THEME_SWITCH_ID, THEME_SWITCH_SCRIPT } from '@/constants';
import type { Theme } from '@/types';
import { InlineScript } from '@/components/ui';

const OPTIONS: readonly [Theme, 'themeDay' | 'themeNight'][] = [['light', 'themeDay'], ['dark', 'themeNight']];

export function ThemeSwitch() {
  const t = useTranslations('common');
  const theme = useTheme();
  useLayoutEffect(restoreTheme, []);
  useEffect(() => followSystemTheme(), []);
  return (
    <>
      <div className="theme" id={THEME_SWITCH_ID} role="group" aria-label={t('themeLabel')}>
        {OPTIONS.map(([value, key]) => (
          <button key={value} type="button" value={value} aria-pressed={theme === value} onClick={() => setTheme(value, true)} suppressHydrationWarning>
            {t(key)}
          </button>
        ))}
      </div>
      <InlineScript html={THEME_SWITCH_SCRIPT} />
    </>
  );
}
