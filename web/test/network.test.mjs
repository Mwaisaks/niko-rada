import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkOnline, PING_URL } from '../network.js';

test('navigator says offline: trusted at once, no request sent', async () => {
  let calls = 0;
  assert.equal(await checkOnline({ nav: { onLine: false }, fetchFn: async () => { calls++; } }), false);
  assert.equal(calls, 0);
});

test('navigator says online but nothing is reachable (docker0 up, Wi-Fi off): offline', async () => {
  assert.equal(await checkOnline({ nav: { onLine: true }, fetchFn: async () => { throw new TypeError('Failed to fetch'); } }), false);
});

test('reachable: online; the request carries no cookies or referrer and is not cached', async () => {
  let seen;
  assert.equal(await checkOnline({ nav: { onLine: true }, fetchFn: async (url, o) => { seen = { url, o }; } }), true);
  assert.equal(seen.url, PING_URL);
  assert.equal(seen.o.credentials, 'omit');
  assert.equal(seen.o.referrerPolicy, 'no-referrer');
  assert.equal(seen.o.cache, 'no-store');
  assert.equal(seen.o.body, undefined);
});

test('a request that hangs counts as offline after the timeout', async () => {
  const hang = (_, { signal }) => new Promise((_, rej) => signal.addEventListener('abort', () => rej(new Error('aborted'))));
  assert.equal(await checkOnline({ nav: { onLine: true }, fetchFn: hang, timeoutMs: 20 }), false);
});

test('connection lost while checking: offline', async () => {
  const nav = { onLine: true };
  assert.equal(await checkOnline({ nav, fetchFn: async () => { nav.onLine = false; } }), false);
});
