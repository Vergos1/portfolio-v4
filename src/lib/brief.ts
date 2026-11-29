'use client';
import { BRIEF_API, BRIEF_SEND_TIMEOUT_MS } from '@/constants';
import type { BriefPayload } from '@/types';

export async function postBrief(payload: BriefPayload): Promise<boolean> {
  try {
    const res = await fetch(BRIEF_API.submit, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: AbortSignal.timeout(BRIEF_SEND_TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => null)) as { ok?: unknown } | null;
    return res.ok && body?.ok === true;
  } catch {
    return false;
  }
}

export const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, Math.max(0, ms)));
