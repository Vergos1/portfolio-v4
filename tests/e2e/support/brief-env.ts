const E2E_PORT = Number(process.env.E2E_PORT || 3400);
export const MOCK_TELEGRAM_PORT = Number(process.env.E2E_TELEGRAM_PORT || E2E_PORT + 1);
export const MOCK_TELEGRAM_URL = `http://127.0.0.1:${MOCK_TELEGRAM_PORT}`;

export const TEST_SECRETS = {
  TELEGRAM_BOT_TOKEN: '7000000001:E2E-only_tg-token_q8Zr4LmW2nXv6PbT3sKd',
  TELEGRAM_CHAT_ID: '-1009988776655',
  ALTCHA_HMAC_KEY: 'e2e-only-hmac-key_5c1f0e9b7a3d42c8b6e4f1a2d9c7e3b0',
} as const;

export const BRIEF_SERVER_ENV = {
  ...TEST_SECRETS, TELEGRAM_API_BASE: MOCK_TELEGRAM_URL, TRUSTED_PROXY_HOPS: '1',
  // every name of the store is blanked: a local .env must never point a test run at the real Redis
  UPSTASH_REDIS_REST_URL: '', UPSTASH_REDIS_REST_TOKEN: '', KV_REST_API_URL: '', KV_REST_API_TOKEN: '', VERCEL: '',
};

export const TELEGRAM_DOWN = 'telegram-down-e2e';
