/* The few hooks e2e tests cannot express with getByRole / getByText / alt / href alone.
   Hooks and cross-locale accessible names that several specs use live here; a hook only one spec needs lives
   in that spec's support file (<spec>.selectors.ts or the *Sel object of <spec>.helpers.ts). Each hook is
   defined once, so a markup refactor (classes → data attributes, a new toast component…) changes one file. */
import type { Locator, Page } from '@playwright/test';
import { LOCALES, MESSAGES, escapeRegExp } from './i18n';

type Messages = (typeof MESSAGES)[keyof typeof MESSAGES];

/** RegExp source matching one translated string in any site language. */
const anyOf = (pick: (m: Messages) => string) => `(?:${LOCALES.map(l => escapeRegExp(pick(MESSAGES[l]))).join('|')})`;
/** Exact accessible name in any site language. */
const name = (pick: (m: Messages) => string) => new RegExp(`^${anyOf(pick)}$`);

export const sel = {
  /** Main navigation in the header. */
  mainNav: (page: Page) => page.getByRole('navigation', { name: name(m => m.common.navLabel) }),

  /** «Меню» in the header (≤ 980 px, with JS): a disclosure button, aria-expanded, aria-controls = the sheet. */
  menuButton: (page: Page) => page.getByRole('button', { name: name(m => m.common.menu) }),
  /** The menu sheet's navigation (every page in big type), named «Меню» as well; only there while the menu is open. */
  menuNav: (page: Page) => page.getByRole('navigation', { name: name(m => m.common.menu) }),

  /**
   * УКР / ENG switch; the current language link has aria-current="true". On a phone it waits in the closed menu
   * (fixtures showPrefs opens it); includeHidden finds it there all the same.
   */
  langSwitch: (page: Page, { includeHidden = false } = {}) => page.getByRole('group', { name: name(m => m.common.langLabel), includeHidden }),

  /** «День / Ніч» switch next to УКР / ENG; the button of the current theme has aria-pressed="true". */
  themeSwitch: (page: Page) => page.getByRole('group', { name: name(m => m.common.themeLabel) }),
  /**
   * One button of the theme switch: 'light' = «День», 'dark' = «Ніч» (shown in capitals). Pass `pressed` to match one
   * state, includeHidden to find it in the closed menu of a phone as well.
   */
  themeButton: (page: Page, theme: 'light' | 'dark', pressed?: boolean, { includeHidden = false } = {}) =>
    page.getByRole('group', { name: name(m => m.common.themeLabel), includeHidden })
      .getByRole('button', { name: new RegExp(`^${anyOf(m => (theme === 'dark' ? m.common.themeNight : m.common.themeDay))}$`, 'i'), pressed, includeHidden }),

  /**
   * «Котики» switch in the footer, named by what it shows («Котики: увімк / вимк», shown in capitals); pressed = cats on.
   * Pass `pressed` to match one state only.
   */
  catsToggle: (page: Page, pressed?: boolean) =>
    // one steady name («Котики»); the state is only aria-pressed (the visible «Котики: увімк / вимк» starts with the name)
    page.getByRole('button', { name: new RegExp(`^(?:${anyOf(m => m.common.memesName)})$`, 'i'), pressed }),

  /** Header clock «Київ 14:05» (changes every minute: mask it in screenshots). */
  clock: (page: Page) => page.getByText(new RegExp(`^${anyOf(m => m.common.clock)} (?:--:--|\\d\\d:\\d\\d)$`)),

  /**
   * «Про мене»: the typographic card that stands in for the meme when cats are off (aria-hidden, no role).
   * Found by its text (about.phTop / phBig / phBot): the innermost element that holds all of its lines.
   */
  aboutPlaceholder: (page: Page, lines: readonly string[]) =>
    lines.reduce((card, line) => card.filter({ has: page.getByText(line, { exact: true }) }), page.locator('*')).last(),

  /* ---------- CSS hooks: no role or accessible name to rely on ---------- */

  /** Toast sticker: one live region, created on the first toast and emptied between toasts. */
  toast: (page: Page) => page.locator('#toastbox'),

  /** Meme pictures (cats). All of them disappear when cats are off. */
  memes: (scope: Page | Locator) => scope.locator('.meme'),

  /** Cats of the cat shower (decorative layer, alt=""). */
  catRain: (page: Page) => page.locator('.catrain img'),

  /** Rolling balls along the bottom edge of the window (decorative, aria-hidden). The CV and the 404 page switch them off. */
  rollingBalls: (page: Page) => page.locator('.rolls .roll'),

  /** 404 page: the big cut-out «404» that takes the meme's place when cats are off (aria-hidden; CSS draws its letters). */
  cutout404: (page: Page) => page.locator('.big404'),
};
