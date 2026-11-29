import type { PressMast } from '@/types';

export const PRESS_T = {
  INK_O: 60, INK_K: 160, SETTLE: 80, MIN_PRINT: 280, DRIFT_AT: 600, DRIFT: 800,
  SNAP_BOOT: 160, SNAP: 120, STAMP_AT: 60, STAMP: 320, THUD: 380,
  DROP_BOOT_STAMP: 500, DROP_BOOT_PLAIN: 200, DROP_BOOT: 460, DROP_BOOT_M: 420, DROP_BOOT_ROT: 1.6,
  CAP: 2500, BAIL: 2600, WATCHDOG: 3200, SKIP_DROP: 300, BOOT_LATE: 1500, STAMP_MAX_V: 1500, STAMP_MAX_R: 2000,
  FEED: 260, FEED_M: 240, FEED_ROT: -1.2, PLATE_O_AT: 200, PLATE_K_AT: 260, NAVIGATE_AT: 260,
  REVEAL_MIN: 340, IMG_WAIT: 300, DROP_AFTER_SNAP: 80, DROP: 420, DROP_M: 400, DROP_ROT: 1.2,
  FEED_X: 320, FEED_X_ROT: 0.8, PLATE_O_AT_X: 260, PLATE_K_AT_X: 320, NAVIGATE_AT_X: 320, REVEAL_MIN_X: 400, EXIT_X: 500, EXIT_X_ROT: -0.8,
  LIFT: 100, LANG_O: 100, LANG_K: 140, LANG_SNAP_MIN: 260, JUMP: 100, MISPRINT_AT: 60, DROP_404_AT: 500,
  SLOW_AT: 710, STATUS_AT: 1000, STICKER_AT: 1600, STICKER: 350, NAV_CAP: 6000, NAV_WATCHDOG: 6600, LATE_FADE: 150, STICKER_OUT: 300,
  ARRIVE_TTL: 2400, CROSS_TAB: 1800000, STAMP_TRACK: 40,
} as const;

export const PRESS_OFFSET = { O: [8, -6], K: [-4, 3], DRIFT_END: [12, -3], JUMP: [15, -10], LIFT: [0, -14] } as const;
export const PRESS_SETTLE_SCALE = 1.035;

export const PRESS_EASE = {
  feed: ['linear(0,.294,.518,.684,.802,.884,.938,.97,.988,.996,.999,1,1)', 'cubic-bezier(.165,.84,.44,1)'],
  tray: ['cubic-bezier(.7,0,.2,1)', 'cubic-bezier(.7,0,.2,1)'],
  register: ['linear(0,.242,.449,.624,.77,.887,.98,1.051,1.101,1.133,1.15,1.154,1.147,1.132,1.112,1.087,1.062,1.039,1.019,1.005,1)', 'cubic-bezier(.38,1.58,.415,1.195)'],
  stamp: ['linear(0,0,0,.001,.004,.013,.031,.068,.132,.237,.402,.647,1)', 'cubic-bezier(.755,.05,.855,.06)'],
  settle: ['linear(0,.23,.421,.578,.704,.802,.875,.928,.963,.984,.995,.999,1)', 'cubic-bezier(.215,.61,.355,1)'],
  lift: ['linear(0,.001,.005,.016,.037,.072,.125,.198,.296,.422,.579,.77,1)', 'cubic-bezier(.55,.055,.675,.19)'],
  drift: ['cubic-bezier(.37,0,.63,1)', 'cubic-bezier(.37,0,.63,1)'],
} as const;

export const PRESS_PHONE_QUERY = '(max-width: 700px)';
export const PRESS_EVENT_PREFIX = 'press:';

const REG = '<svg viewBox="0 0 30 30"><g class="press-o"><circle cx="15" cy="15" r="8"/><path d="M15 0V30M0 15H30"/></g><g class="press-k"><circle cx="15" cy="15" r="8"/><path d="M15 0V30M0 15H30"/></g></svg>';
export const PRESS_TEMPLATE = '<span class="press-top" tabindex="-1"></span><p class="press-status" role="status" aria-live="polite"></p>'
  + '<div class="press-frame" aria-hidden="true" hidden><div class="press-sheet"><div class="press-paper"><div class="press-marks">'
  + '<i class="press-crop press-tl"></i><i class="press-crop press-tr"></i><i class="press-crop press-bl"></i><i class="press-crop press-br"></i>'
  + ['t', 'b', 'l', 'r'].map(s => `<span class="press-reg press-${s}">${REG}</span>`).join('') + '<span class="press-slug"></span></div>'
  + '<div class="press-proof" data-proof="cover"><div class="press-box"><div class="press-plate press-o"></div><div class="press-plate press-k"></div>'
  + '<div class="press-plate press-k0" hidden></div><div class="press-stamp" hidden></div></div></div><div class="press-sticker" hidden></div></div></div></div>';

const mastSvg = (m: PressMast, part: 'w1' | 'w2', d: string) =>
  `<svg viewBox="0 ${m.top} ${m[part].w} ${m.h}" style="width:${m[part].w / 1000}em;height:${m.h / 1000}em">${d ? `<path d="${d}"/>` : ''}</svg>`;
export const pressMastHTML = (m: PressMast, plate: 'o' | 'k') =>
  plate === 'o' ? mastSvg(m, 'w1', '') + mastSvg(m, 'w2', m.w2.tag) : mastSvg(m, 'w1', m.w1.d) + mastSvg(m, 'w2', m.w2.d);
