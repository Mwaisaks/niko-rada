import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Rag } from '../rag.js';
import { GUIDE, buildGuidePrompt, validateGuide, GuideValidationError } from '../agent.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const rag = new Rag(readFileSync(root + 'web/corpus/cards.jsonl', 'utf8'));
const fx = JSON.parse(readFileSync(root + 'test/fixtures/agent_parity.json', 'utf8'));

for (const p of fx.prompts) {
  test(`Guide prompt identical to Dart [${p.lang}] ${p.query.slice(0, 50)}`, () => {
    const cards = rag.retrieveTopK(p.query, GUIDE.maxCards);
    assert.deepEqual(cards.map((c) => c.id), p.cardIds);
    assert.equal(buildGuidePrompt(p.query, cards, p.lang), p.prompt);
  });
}

const vCards = fx.validatorCardIds.map((id) => rag.cardById(id));
for (const v of fx.verdicts) {
  test(`Guide validator matches Dart (${v.status}): ${JSON.stringify(v.raw).slice(0, 60)}`, () => {
    let got;
    try {
      const r = validateGuide(v.raw, vCards);
      got = r === null ? { status: 'not_covered' } : { status: 'ok', text: r.text, citedIds: [...r.citedIds].sort() };
    } catch (e) {
      assert.ok(e instanceof GuideValidationError, String(e));
      got = { status: 'rejected', reason: e.reason };
    }
    const { raw, ...want } = v;
    assert.deepEqual(got, want);
  });
}

test('Guide output budget stays under 256 tokens', () => {
  assert.ok(GUIDE.maxOutputTokens < 256);
});
