/* The brief endpoint under test: fake secrets for the e2e server and the local Telegram mock that stands in for the
   Bot API (playwright.config.ts starts both). The values are long and odd on purpose: if one of them shows up in a
   client bundle or a response, a plain text search finds it. */

const E2E_PORT = Number(process.env.E2E_PORT || 3400);
/** The mock Bot API listens next to the e2e server. */
export const MOCK_TELEGRAM_PORT = Number(process.env.E2E_TELEGRAM_PORT || E2E_PORT + 1);
export const MOCK_TELEGRAM_URL = `http://127.0.0.1:${MOCK_TELEGRAM_PORT}`;

export const TEST_SECRETS = {
  TELEGRAM_BOT_TOKEN: '7000000001:E2E-only_tg-token_q8Zr4LmW2nXv6PbT3sKd',
  TELEGRAM_CHAT_ID: '-1009988776655',
  ALTCHA_HMAC_KEY: 'e2e-only-hmac-key_5c1f0e9b7a3d42c8b6e4f1a2d9c7e3b0',
} as const;

/**
 * Environment of the e2e `next start`: the fake secrets, the mock as the Bot API, and one trusted proxy hop, so the server
 * reads the visitor's address from the last X-Forwarded-For entry as it would behind nginx (src/server/client-ip.ts):
 * each test sends an address of its own and never shares a rate-limit bucket. Memory stores: no Upstash, not Vercel.
 */
export const BRIEF_SERVER_ENV = {
  ...TEST_SECRETS, TELEGRAM_API_BASE: MOCK_TELEGRAM_URL, TRUSTED_PROXY_HOPS: '1',
  UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', VERCEL: '',
};

/** A brief whose text contains this makes the mock answer like a broken Telegram (HTTP 500). */
export const TELEGRAM_DOWN = 'telegram-down-e2e';
