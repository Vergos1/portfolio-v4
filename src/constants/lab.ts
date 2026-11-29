export const LAB_HOST = Object.freeze({
  NEAR_MARGIN: '100% 0px',
  VISIBLE_MARGIN: '80px 0px',
});

export const LAB_NUMBER_LOCALE: Readonly<Record<string, string>> = Object.freeze({ uk: 'uk-UA', en: 'en-GB' });

export const LAB_LAYOUT_SHIFT = Object.freeze({
  VW: 360, VH: 640,
  WAVES: [600, 1200, 1800] as readonly number[],
  FINAL: 2400,
  TAP_UNTIL: 6000,
  INPUT_WINDOW: 500,
  GOOD: 0.1, POOR: 0.25,
  MOVE_MIN: 3,
  KEEP: 6,
  RULER_MAX: 0.5,
  PHOTO: '/img/zerno-bowl.webp',
  PHOTO_W: 720, PHOTO_H: 540,
  THUMB: 'data:image/webp;base64,UklGRoYAAABXRUJQVlA4IHoAAACQAgCdASoQAAwAAkA4JZACdAYvD20svY+ynOH5gAD+8pBb35GVgT5p9yLgfbB7Ofs5/tT1zeSmjF5qpzR0JffaWrZxfBCefdOJKKiukiPx8M70MLToQmW4Kk+rmAnjce0ZtvzjD/6XPtVMHzlRobVkpktJmL0cmOAAAA==',
});

export const LAB_INPUT_DELAY = Object.freeze({
  WORK: 300, CHUNK: 40,
  BURST: 1500, CAP: 5,
  GOOD: 200, POOR: 500,
  SCALE: 1000,
  NO_ENTRY: 1000,
  MAX_LINES: 20, KEEP: 6,
  FAST_MARK: 48,
  DURATION_THRESHOLD: 16,
  PENDING_MAX: 3000,
  GROUPS_KEPT: 60,
});

export const LAB_BUS_LANE = Object.freeze({
  SPEED: 320,
  WIDGETS: [[120, 1500], [80, 1000], [150, 2000], [50, 500], [200, 2500]] as readonly (readonly [number, number])[],
  VISIBLE: 0.6, SCROLL_QUIET: 400, IDLE_PEEL: 20000, SAY_AFTER: 2000,
  WINDOW: 5000, BUF: 600, Y_MAX: 300, LONG: 50, READOUT: 250, SLOW: 30, DPR: 2,
  METRO: 250, RESIZE: 150,
  FILLS: 5,
});

export const LAB_PAGE_TURN_PIN = 1.6;
