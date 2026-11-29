export const MENU_ID = 'site-menu';
export const MENU_MAX_WIDTH = 980;
export const MENU_WIDE_QUERY = `(min-width: ${MENU_MAX_WIDTH + 1}px)`;
export const MENU_OPEN_CLASS = 'menu-open';

export const MENU_MOTION = {
  in: 0.38, rowsAt: 0.1, row: 0.3, stagger: 0.03, stripAt: 0.22, noteAt: 0.3, note: 0.35, out: 0.28, fade: 0.18,
} as const;
