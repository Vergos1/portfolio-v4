import type { Locator, Page } from '@playwright/test';
import { LOCALES, MESSAGES, escapeRegExp } from './i18n';

type Messages = (typeof MESSAGES)[keyof typeof MESSAGES];

const anyOf = (pick: (m: Messages) => string) => `(?:${LOCALES.map(l => escapeRegExp(pick(MESSAGES[l]))).join('|')})`;
const name = (pick: (m: Messages) => string) => new RegExp(`^${anyOf(pick)}$`);

export const sel = {
  mainNav: (page: Page) => page.getByRole('navigation', { name: name(m => m.common.navLabel) }),

  menuButton: (page: Page) => page.getByRole('button', { name: name(m => m.common.menu) }),
  menuNav: (page: Page) => page.getByRole('navigation', { name: name(m => m.common.menu) }),

  langSwitch: (page: Page, { includeHidden = false } = {}) => page.getByRole('group', { name: name(m => m.common.langLabel), includeHidden }),

  themeSwitch: (page: Page) => page.getByRole('group', { name: name(m => m.common.themeLabel) }),
  themeButton: (page: Page, theme: 'light' | 'dark', pressed?: boolean, { includeHidden = false } = {}) =>
    page.getByRole('group', { name: name(m => m.common.themeLabel), includeHidden })
      .getByRole('button', { name: new RegExp(`^${anyOf(m => (theme === 'dark' ? m.common.themeNight : m.common.themeDay))}$`, 'i'), pressed, includeHidden }),

  catsToggle: (page: Page, pressed?: boolean) =>
    // one steady name («Котики»); the state is only aria-pressed (the visible «Котики: увімк / вимк» starts with the name)
    page.getByRole('button', { name: new RegExp(`^(?:${anyOf(m => m.common.memesName)})$`, 'i'), pressed }),

  clock: (page: Page) => page.getByText(new RegExp(`^${anyOf(m => m.common.clock)} (?:--:--|\\d\\d:\\d\\d)$`)),

  aboutPlaceholder: (page: Page, lines: readonly string[]) =>
    lines.reduce((card, line) => card.filter({ has: page.getByText(line, { exact: true }) }), page.locator('*')).last(),

  toast: (page: Page) => page.locator('#toastbox'),

  memes: (scope: Page | Locator) => scope.locator('.meme'),

  catRain: (page: Page) => page.locator('.catrain img'),

  rollingBalls: (page: Page) => page.locator('.rolls .roll'),

  cutout404: (page: Page) => page.locator('.big404'),
};
