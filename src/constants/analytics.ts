/** Google Analytics 4: loaded only after the visitor says yes (components/layout/consent). */
export const GA_ID = 'G-0HPLCJZZRB';
export const CONSENT_KEY = 'consent';
/** Fired by the footer's «Cookies» button: ask again. */
export const CONSENT_ASK_EVENT = 'consent:ask';
/** localhost only: lets the tests turn the banner on in a build that has no analytics. */
export const GA_TEST_KEY = 'gaTest';
/** Copy buttons of the contacts → the channel reported. */
export const COPY_CHANNELS: Record<string, string> = { 'c-mail': 'email', 'c-tg': 'telegram', 'c-dj': 'djinni', 'c-gh': 'github' };
