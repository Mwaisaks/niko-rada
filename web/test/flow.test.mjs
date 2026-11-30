import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Rag } from '../rag.js';
import { AnswerFlow, LimitedReason, EMERGENCY_CONTACTS_CARD_ID } from '../flow.js';
import { Preference, Mode, resolveMode, availabilityOf, InferenceError } from '../routing.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const rag = new Rag(readFileSync(root + 'web/corpus/cards.jsonl', 'utf8'));
const tearGas = 'There is tear gas. What do I do right now?';

/** Scripted adapter: availability state + queued replies (strings or InferenceError). Records calls. */
function fake({ online = true, onDeviceStatus = 'available', consent = false, error = null, replies = [] } = {}) {
  const calls = [];
  return {
    calls,
    async availability() {
      return availabilityOf({ online, onDeviceStatus, cloudConsent: consent, error });
    },
    async generate(prompt, opts) {
      calls.push({ prompt, ...opts });
      const r = replies.shift();
      if (r instanceof Error) throw r;
      return { text: r, route: 'on_device', mode: 'only_on_device', latencyMs: 5, fallbackReason: null };
    },
  };
}
const ids = (cards) => cards.map((c) => c.id);

test('off-topic: refused with the emergency contacts, model never called', async () => {
  const inf = fake();
  for (const q of ['best chapati recipe', 'Write me a poem about football', '   ']) {
    const out = await new AnswerFlow(inf, rag).answer(q);
    assert.equal(out.kind, 'refused', q);
    assert.equal(out.contacts[0].id, EMERGENCY_CONTACTS_CARD_ID);
  }
  assert.equal(inf.calls.length, 0);
});

test('in-corpus EN: one call, 2 cards in the prompt, prefers on-device, budget < 256, cited answer', async () => {
  const inf = fake({ replies: ['1. Move upwind and uphill. [teargas-001]\n2. Do not rub your eyes. [teargas-001]'] });
  const out = await new AnswerFlow(inf, rag).answer(tearGas);
  assert.equal(inf.calls.length, 1);
  assert.equal(inf.calls[0].preference, Preference.preferOnDevice);
  assert.ok(inf.calls[0].maxOutputTokens < 256);
  assert.equal((inf.calls[0].prompt.match(/<source id=/g) || []).length, 2);
  assert.equal(out.kind, 'guided');
  assert.deepEqual(ids(out.cards), ['teargas-001', 'teargas-002']);
  assert.equal(out.steps.length, 2);
  assert.equal(out.route, 'on_device');
});

test('offline and no on-device model: limited (noRoute), no call', async () => {
  const inf = fake({ online: false, onDeviceStatus: 'unavailable' });
  const out = await new AnswerFlow(inf, rag).answer(tearGas);
  assert.equal(out.kind, 'limited');
  assert.equal(out.reason, LimitedReason.noRoute);
  assert.deepEqual(ids(out.cards), ['teargas-001', 'teargas-002']);
  assert.equal(out.contacts[0].id, EMERGENCY_CONTACTS_CARD_ID);
  assert.equal(inf.calls.length, 0);
});

test('online, no on-device model, no consent: limited (noConsent), no call', async () => {
  const inf = fake({ onDeviceStatus: 'downloadable' });
  const out = await new AnswerFlow(inf, rag).answer(tearGas);
  assert.equal(out.reason, LimitedReason.noConsent);
  assert.equal(inf.calls.length, 0);
});

test('Kiswahili needs the cloud: without consent → limited with the verified Kiswahili cards', async () => {
  const inf = fake();
  const out = await new AnswerFlow(inf, rag).answer('Kuna machozi ya kutoa. Nifanye nini?', 'sw');
  assert.equal(out.kind, 'limited');
  assert.equal(out.reason, LimitedReason.noConsent);
  assert.equal(inf.calls.length, 0);
});

test('Kiswahili with consent, online: one cloud-only call', async () => {
  const inf = fake({ consent: true, replies: ['NOT_COVERED'] });
  await new AnswerFlow(inf, rag).answer('Kuna machozi ya kutoa. Nifanye nini?', 'sw');
  assert.equal(inf.calls[0].preference, Preference.onlyInCloud);
  assert.match(inf.calls[0].prompt, /Reply in clear, simple Kiswahili\./);
});

test('Kiswahili with consent but offline (on-device ready): limited (offline)', async () => {
  const inf = fake({ consent: true, online: false });
  const out = await new AnswerFlow(inf, rag).answer('Kuna machozi ya kutoa. Nifanye nini?', 'sw');
  assert.equal(out.reason, LimitedReason.offline);
});

test('Firebase not configured: limited (notConfigured)', async () => {
  const out = await new AnswerFlow(fake({ error: 'FIREBASE_NOT_CONFIGURED' }), rag).answer(tearGas);
  assert.equal(out.reason, LimitedReason.notConfigured);
});

test('hostile or uncited output is never shown: limited (modelOutputRejected)', async () => {
  for (const bad of [
    '1. Move upwind. [teargas-001]\n2. Call 0700 000 000. [teargas-001]',
    '1. Move upwind. [teargas-001]\n2. Get help at https://example.com [teargas-001]',
    '1. Move upwind.\n2. Do not rub your eyes.',
    'I cannot help with that.',
  ]) {
    const out = await new AnswerFlow(fake({ replies: [bad] }), rag).answer(tearGas);
    assert.equal(out.kind, 'limited', bad);
    assert.equal(out.reason, LimitedReason.modelOutputRejected, bad);
    assert.equal(out.text, undefined);
  }
});

test('NOT_COVERED and model errors are distinct limited reasons', async () => {
  assert.equal((await new AnswerFlow(fake({ replies: ['NOT_COVERED'] }), rag).answer(tearGas)).reason, LimitedReason.modelNotCovered);
  const down = fake({ replies: [new InferenceError('NO_ROUTE', 'offline, no model')] });
  assert.equal((await new AnswerFlow(down, rag).answer(tearGas)).reason, LimitedReason.noRoute);
  const err = fake({ replies: [new InferenceError('MODEL_ERROR', 'boom')] });
  assert.equal((await new AnswerFlow(err, rag).answer(tearGas)).reason, LimitedReason.modelUnavailable);
});

test('each call carries only its own situation (no session)', async () => {
  const inf = fake({ replies: ['NOT_COVERED', 'NOT_COVERED'] });
  const flow = new AnswerFlow(inf, rag);
  await flow.answer(tearGas);
  await flow.answer('I am being followed. How do I get to safety?');
  assert.ok(!inf.calls[1].prompt.includes('tear gas. What do I do'));
  assert.ok(inf.calls[1].prompt.includes('<situation>I am being followed.'));
});

// Routing table: same rows as resolveMode in lib/inference/hybrid_inference_service.dart.
test('resolveMode: consent decides which mode may be sent', () => {
  const rows = [
    [Preference.preferOnDevice, true, Mode.PREFER_ON_DEVICE],
    [Preference.preferOnDevice, false, Mode.ONLY_ON_DEVICE],
    [Preference.onlyOnDevice, true, Mode.ONLY_ON_DEVICE],
    [Preference.onlyOnDevice, false, Mode.ONLY_ON_DEVICE],
    [Preference.preferInCloud, true, Mode.PREFER_IN_CLOUD],
    [Preference.preferInCloud, false, Mode.ONLY_ON_DEVICE],
    [Preference.onlyInCloud, true, Mode.ONLY_IN_CLOUD],
    [Preference.onlyInCloud, false, null],
  ];
  for (const [p, c, m] of rows) assert.equal(resolveMode(p, c), m, `${p} consent=${c}`);
});

test('availability: only "available" counts as on-device ready; cloud needs online + consent', () => {
  assert.equal(availabilityOf({ online: true, onDeviceStatus: 'downloadable', cloudConsent: false }).anyRoute, false);
  assert.equal(availabilityOf({ online: true, onDeviceStatus: 'downloadable', cloudConsent: true }).canUseCloud, true);
  assert.equal(availabilityOf({ online: false, onDeviceStatus: 'available', cloudConsent: true }).canUseCloud, false);
  assert.equal(availabilityOf({ online: false, onDeviceStatus: 'available', cloudConsent: false }).canUseDevice, true);
  assert.equal(availabilityOf({ online: true, onDeviceStatus: 'available', cloudConsent: true, error: 'X' }).anyRoute, false);
});
