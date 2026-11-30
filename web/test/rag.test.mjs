// Run: node --test web/test/   (Node 20+, no dependencies)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Rag } from '../rag.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (p) => readFileSync(root + p);
const sha256 = (b) => createHash('sha256').update(b).digest('hex');

test('web corpus is a byte-for-byte copy of assets/corpus/cards.jsonl (run tool/sync_web_corpus.sh)', () => {
  assert.equal(sha256(read('web/corpus/cards.jsonl')), sha256(read('assets/corpus/cards.jsonl')));
});

const rag = new Rag(read('web/corpus/cards.jsonl').toString('utf8'));
const fixture = JSON.parse(read('test/fixtures/gate_parity.json').toString('utf8'));

test('card count matches the Dart side', () => {
  assert.equal(rag.cardCount, fixture.corpusCards);
});

for (const c of fixture.cases) {
  test(`[${c.group}/${c.lang}] ${c.query}`, () => {
    const ids = rag.retrieveTopK(c.query, 4).map((x) => x.id);
    assert.equal(ids.length > 0, c.accepted, 'gate decision');
    assert.deepEqual(ids, c.top4, 'top-4 order');
  });
}

test('empty and whitespace queries are refused', () => {
  assert.equal(rag.passesGate(''), false);
  assert.equal(rag.passesGate('   '), false);
});

test('the emergency contacts card exists and is verified', () => {
  const c = rag.cardById('contacts-001');
  assert.ok(c);
  assert.equal(c.verified, true);
});
