import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clientIp, readIpTrust, SHARED_IP_KEY, trustsProxyHeaders } from '../../src/server/client-ip.ts';
import { MemorySlidingWindow, UpstashSlidingWindow } from '../../src/server/rate-limit.ts';
import { MemoryReplayStore, RedisReplayStore } from '../../src/server/replay-store.ts';
import { readRedisEnv } from '../../src/server/redis-env.ts';

const headers = (h) => new Headers(h);

test('trust comes from the environment only', () => {
  assert.deepEqual(readIpTrust({}), { vercel: false, proxyHops: 0 });
  assert.deepEqual(readIpTrust({ VERCEL: '1' }), { vercel: true, proxyHops: 0 });
  assert.deepEqual(readIpTrust({ TRUSTED_PROXY_HOPS: '2' }), { vercel: false, proxyHops: 2 });
  for (const bad of ['-1', '1.5', 'yes', '99']) assert.equal(readIpTrust({ TRUSTED_PROXY_HOPS: bad }).proxyHops, 0, bad);
  assert.equal(trustsProxyHeaders({ vercel: false, proxyHops: 0 }), false);
  assert.equal(trustsProxyHeaders({ vercel: true, proxyHops: 0 }), true);
});

test('a bare next start trusts no header: one shared bucket, whatever the visitor sends', () => {
  const none = { vercel: false, proxyHops: 0 };
  assert.equal(clientIp(headers({ 'x-forwarded-for': '203.0.113.7' }), none), SHARED_IP_KEY);
  assert.equal(clientIp(headers({ 'x-real-ip': '203.0.113.7', 'x-vercel-forwarded-for': '203.0.113.8' }), none), SHARED_IP_KEY);
  assert.equal(clientIp(headers({}), none), SHARED_IP_KEY);
});

test('on Vercel: x-vercel-forwarded-for, then x-real-ip; a client X-Forwarded-For never counts', () => {
  const vercel = { vercel: true, proxyHops: 0 };
  assert.equal(clientIp(headers({ 'x-vercel-forwarded-for': '198.51.100.4', 'x-real-ip': '198.51.100.5', 'x-forwarded-for': '1.1.1.1' }), vercel), '198.51.100.4');
  assert.equal(clientIp(headers({ 'x-real-ip': '198.51.100.5', 'x-forwarded-for': '1.1.1.1' }), vercel), '198.51.100.5');
  assert.equal(clientIp(headers({ 'x-forwarded-for': '1.1.1.1' }), vercel), SHARED_IP_KEY);
});

test('behind own proxies: the entry TRUSTED_PROXY_HOPS places from the end; anything the visitor prepends is ignored', () => {
  const one = { vercel: false, proxyHops: 1 }, two = { vercel: false, proxyHops: 2 };
  assert.equal(clientIp(headers({ 'x-forwarded-for': '6.6.6.6, 203.0.113.9' }), one), '203.0.113.9');
  assert.equal(clientIp(headers({ 'x-forwarded-for': '6.6.6.6, 203.0.113.9, 10.0.0.2' }), two), '203.0.113.9');
  assert.equal(clientIp(headers({ 'x-forwarded-for': '203.0.113.9' }), two), SHARED_IP_KEY, 'fewer entries than proxies: not trusted');
  assert.equal(clientIp(headers({ 'x-real-ip': '203.0.113.9' }), one), SHARED_IP_KEY, 'x-real-ip is not what the proxy appends');
  assert.equal(clientIp(headers({ 'x-forwarded-for': 'x'.repeat(200) }), one).length, 64);
});

test('memory sliding window: the limit per key, the retry time, other keys untouched', async () => {
  const limiter = new MemorySlidingWindow(2, 60_000);
  assert.deepEqual(await limiter.hit('a'), { ok: true });
  assert.deepEqual(await limiter.hit('a'), { ok: true });
  const third = await limiter.hit('a');
  assert.equal(third.ok, false);
  assert.ok(third.retryAfterSec > 0 && third.retryAfterSec <= 60);
  assert.deepEqual(await limiter.hit('b'), { ok: true });
});

test('memory replay store: once per key until it expires; full of live keys it refuses', async () => {
  const store = new MemoryReplayStore(2), later = Date.now() + 60_000;
  assert.equal(await store.claim('s1', later), true);
  assert.equal(await store.claim('s1', later), false);
  assert.equal(await store.claim('s0', Date.now() - 1), true, 'stored, already expired');
  assert.equal(await store.claim('s0', later), true, 'an expired claim does not block');
  assert.equal(await store.claim('s2', later), false, 'full of live entries: fails closed');
});

test('Redis replay store: SET NX PXAT with the challenge expiry, under its prefix', async () => {
  const calls = [], keys = new Set();
  const redis = { set: async (key, value, opts) => { calls.push([key, value, opts]); if (keys.has(key)) return null; keys.add(key); return 'OK'; } };
  const store = new RedisReplayStore(redis, 'brief:altcha:'), at = Date.now() + 300_000.4;
  assert.equal(await store.claim('sig', at), true);
  assert.equal(await store.claim('sig', at), false);
  assert.deepEqual(calls[0], ['brief:altcha:sig', '1', { nx: true, pxat: Math.ceil(at) }]);
  assert.equal(await store.claim('old', Date.now() - 1), false, 'an expired challenge is never claimed');
  assert.equal(calls.length, 2);
  const broken = new RedisReplayStore({ set: async () => { throw new Error('down'); } });
  await assert.rejects(broken.claim('sig', at), 'a store that cannot answer rejects: the brief is refused');
});

test('Upstash sliding window: success passes, a refusal says when to retry, an unreachable Redis lets the hit pass', async () => {
  const at = (success, reset) => ({ limit: async () => ({ success, reset, limit: 5, remaining: 0, pending: Promise.resolve() }) });
  assert.deepEqual(await new UpstashSlidingWindow(at(true, 0)).hit('k'), { ok: true });
  const refused = await new UpstashSlidingWindow(at(false, Date.now() + 42_000)).hit('k');
  assert.equal(refused.ok, false);
  assert.ok(refused.retryAfterSec >= 41 && refused.retryAfterSec <= 42);
  let told = 0;
  const down = new UpstashSlidingWindow({ limit: async () => { throw new Error('down'); } }, () => { told++; });
  assert.deepEqual(await down.hit('k'), { ok: true });
  assert.equal(told, 1);
});

test('Redis credentials: the UPSTASH_REDIS_REST_* pair, or the KV_REST_API_* pair of the Vercel integration', () => {
  assert.deepEqual(readRedisEnv({ UPSTASH_REDIS_REST_URL: ' https://a.example ', UPSTASH_REDIS_REST_TOKEN: 't1' }), { url: 'https://a.example', token: 't1' });
  assert.deepEqual(readRedisEnv({ KV_REST_API_URL: 'https://b.example', KV_REST_API_TOKEN: 't2' }), { url: 'https://b.example', token: 't2' });
  // our own names win, and the two pairs are never mixed
  assert.deepEqual(readRedisEnv({ UPSTASH_REDIS_REST_URL: 'https://a.example', KV_REST_API_URL: 'https://b.example', KV_REST_API_TOKEN: 't2' }), { url: 'https://a.example', token: '' });
  assert.deepEqual(readRedisEnv({}), { url: '', token: '' });
});
