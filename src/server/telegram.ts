import 'server-only';
import { TELEGRAM_TIMEOUT_MS } from '@/constants';
import { logWarn } from './log';

/* Bot API sendMessage, server side only (the token is part of the URL). One attempt with a hard timeout: no retries,
   so a slow or failing Telegram can never pile requests up. The log gets the outcome, never the URL or the error. */

export type TelegramTarget = { api: string; token: string; chatId: string };

export async function sendTelegramMessage({ api, token, chatId }: TelegramTarget, html: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TELEGRAM_TIMEOUT_MS);
  try {
    const res = await fetch(`${api}/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: 'HTML', link_preview_options: { is_disabled: true } }),
      signal: controller.signal,
      cache: 'no-store',
      redirect: 'error',
    });
    const body = (await res.json().catch(() => null)) as { ok?: unknown } | null;
    if (res.ok && body?.ok === true) return true;
    logWarn('telegram refused', { status: res.status });
    return false;
  } catch {
    logWarn('telegram unreachable', { timeout: controller.signal.aborted });
    return false;
  } finally {
    clearTimeout(timer);
  }
}
