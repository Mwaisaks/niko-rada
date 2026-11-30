import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConsentStore, safeStorage, CURRENT_VERSION } from '../consent.js';

function memory(initial = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
}
const throwing = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };

test('default is not granted', () => {
  assert.equal(new ConsentStore(safeStorage(memory())).granted, false);
});

test('grant persists with version and UTC time; a new store reads it back', () => {
  const mem = memory();
  const s = new ConsentStore(safeStorage(mem));
  assert.equal(s.grant(new Date('2026-11-30T05:00:00Z')), true);
  assert.equal(s.granted, true);
  assert.equal(mem.m.get('niko_rada.cloud_consent'), `v${CURRENT_VERSION}|2026-11-30T05:00:00.000Z`);
  assert.equal(new ConsentStore(safeStorage(mem)).granted, true);
});

test('revoke applies immediately and is persisted', () => {
  const mem = memory();
  const s = new ConsentStore(safeStorage(mem));
  s.grant();
  s.revoke();
  assert.equal(s.granted, false);
  assert.equal(new ConsentStore(safeStorage(mem)).granted, false);
});

test('older version, malformed or missing values mean not granted', () => {
  for (const raw of ['v0|2026-11-30T05:00:00.000Z', 'v1', 'yes', 'v1|not-a-date', '', 'true']) {
    assert.equal(new ConsentStore(safeStorage(memory({ 'niko_rada.cloud_consent': raw }))).granted, false, raw);
  }
});

test('blocked storage never throws: not granted on load; grant works for the session but reports unsaved', () => {
  const s = new ConsentStore(safeStorage(throwing));
  assert.equal(s.granted, false);
  assert.equal(s.grant(), false);
  assert.equal(s.granted, true);
  s.revoke();
  assert.equal(s.granted, false);
});

test('no storage at all (undefined) is handled', () => {
  assert.equal(new ConsentStore(safeStorage(undefined)).granted, false);
});

test('listeners are told about changes', () => {
  const s = new ConsentStore(safeStorage(memory()));
  const seen = [];
  s.onChange((g) => seen.push(g));
  s.grant();
  s.revoke();
  assert.deepEqual(seen, [true, false]);
});
