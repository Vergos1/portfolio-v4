export const ZINE_EASE_NAME = 'zine';
export const ZINE_EASE = '0.7,0,0.2,1';
export const DEFAULT_DURATION = 1;

/** Matter.js is a lazy chunk; pages that use it (the label stack, the lab) fetch it once the page is idle, at the latest
    this many ms in, so it is there before a visitor reaches the physics. */
export const MATTER_IDLE_MS = 2_000;

export const WORKS_MOTION = {
  revealLine: 0.9,
  glide: 0.8,
  stampLine: 0.8,
  stampDelay: 0.8,
} as const;

export const STACK_CEILING_AFTER = 1400;

/** Elements that keep their own native wheel/touch scroll under Lenis, when they have something to scroll (the brief textarea). */
export const LENIS_NATIVE_SCROLL = 'textarea';

export const STEPS_PIN_MEDIA = '(min-width: 901px)';
export const STEPS_PIN_LENGTH = 1.2;
