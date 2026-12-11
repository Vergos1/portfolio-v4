export const HEADER_ID = 'top';
export const HEADER_HIDE_AFTER = 200;
export const HEADER_HIDE_RUN = 12;
/** A finger-scrolled screen keeps its header: sliding it in and out under a moving page flickers on phones. */
export const HEADER_STATIC_MEDIA = '(pointer: coarse)';
export const JUMP_GAP = 10;
export const TOC_JUMP_OFFSET = 100;

export const SPIN = { turnS: 24, easeS: 1.1, starShare: 0.6 } as const;
export const ROLLS = { band: 150, avoid: 'form, button, .btn, .ptag, footer', shownMedia: '(min-width: 901px)', restSpeed: 6 } as const;
export const MODAL_OPEN_CLASS = 'modal-open';
export const SCROLL_GAP_VAR = '--scroll-gap';
