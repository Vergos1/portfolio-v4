import 'server-only';
import { randomBytes } from 'node:crypto';
import { logWarn } from './log';

export type BriefEnv = {
  botToken: string;
  chatId: string;
  hmacKey: string;
  telegramApi: string;
  transport: 'telegram' | 'console';
};

const DEV_HMAC_KEY = randomBytes(32).toString('hex');

const DEFAULT_TELEGRAM_API = 'https://api.telegram.org';
const TOKEN = /^\d{5,}:[\w-]{30,}$/;
const CHAT_ID = /^-?\d{1,20}$|^@\w{5,32}$/;
/** The token travels in the URL path: https only. Plain http only to this machine (the e2e mock of the Bot API). */
const API_BASE = /^https:\/\/[^/?#]+$|^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d{1,5})?$/;

let warned = false;

export function readBriefEnv(): BriefEnv | null {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim() ?? '';
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() ?? '';
  const hmacKey = process.env.ALTCHA_HMAC_KEY?.trim() ?? '';
  const telegramApi = (process.env.TELEGRAM_API_BASE?.trim() || DEFAULT_TELEGRAM_API).replace(/\/+$/, '');
  const problems = [
    !TOKEN.test(botToken) && 'TELEGRAM_BOT_TOKEN',
    !CHAT_ID.test(chatId) && 'TELEGRAM_CHAT_ID',
    hmacKey.length < 32 && 'ALTCHA_HMAC_KEY',
    !API_BASE.test(telegramApi) && 'TELEGRAM_API_BASE',
  ].filter(Boolean);
  if (process.env.NODE_ENV === 'development' && !botToken && !chatId && !hmacKey) {
    if (!warned) { warned = true; logWarn('dev mode: no bot configured, briefs are printed here instead of Telegram'); }
    return { botToken: '', chatId: '', hmacKey: DEV_HMAC_KEY, telegramApi, transport: 'console' };
  }
  if (problems.length) {
    if (!warned) { warned = true; logWarn('not configured', { missing: problems.join(',') }); }
    return null;
  }
  return { botToken, chatId, hmacKey, telegramApi, transport: 'telegram' };
}
