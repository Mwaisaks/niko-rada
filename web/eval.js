// Measures the real English panic-button flow on the on-device model: same gate, route check, SDK call and validator
// as the app. Cloud consent is fixed to false, so every call is ONLY_ON_DEVICE and nothing can reach the cloud.
// Not linked from the app. Results stay on this page until you copy them.
import { init, loadFirebaseConfig, makeInferenceAdapter, onDeviceAvailability } from './inference.js';
import { checkOnline } from './network.js';
import { buildGuidePrompt } from './agent.js';
import { AnswerFlow } from './flow.js';
import { PANIC } from './panic.js';
import { Rag } from './rag.js';

const $ = (id) => document.getElementById(id);

// Candidate wording: same sources, rules and situation; only the output format is spelled out for a small model.
function candidatePrompt(query, cards, lang) {
  const id = cards[0].id;
  return buildGuidePrompt(query, cards, lang).replace(
    /- End every step with the id[^\n]*\n/,
    `- Write each step on its own line as: number, full stop, one short sentence, then its source id in square brackets.\n` +
    `- Every line must end with a source id. Use only these ids: ${cards.map((c) => `[${c.id}]`).join(' ')}. Line format: 1. Short sentence. [${id}]\n` +
    `- Plain text only: no heading, no introduction, no bold, no sub-points.\n`,
  );
}
const PROMPTS = { current: buildGuidePrompt, candidate: candidatePrompt };

let stop = false;
$('stop').addEventListener('click', () => { stop = true; });

$('run').addEventListener('click', async () => {
  $('run').disabled = true;
  stop = false;
  const rounds = Number($('rounds').value);
  const which = $('which').value === 'both' ? ['current', 'candidate'] : [$('which').value];
  const runs = [];
  const total = rounds * which.length * PANIC.length;
  const report = () => {
    const summary = which.map((name) => {
      const r = runs.filter((x) => x.prompt === name);
      const ok = r.filter((x) => x.kind === 'guided');
      const ms = ok.map((x) => x.latencyMs).sort((a, b) => a - b);
      const replied = r.filter((x) => x.raw !== null).length;
      return `${name}: ${ok.length}/${replied} model replies passed the validator (${r.length - replied} runs got no reply); median ${ms[Math.floor(ms.length / 2)] ?? '-'} ms`;
    });
    $('summary').textContent = `${summary.join('\n')}\n${runs.length}/${total} runs done`;
    $('json').value = JSON.stringify({ summary, runs }, null, 1);
  };
  try {
    for (let round = 1; round <= rounds; round++) {
      for (const p of PANIC) {
        for (const name of which) {
          if (stop) return;
          $('summary').textContent += `\nrunning: ${name} / ${p.en} …`;
          const online = await checkOnline();
          let raw = null;
          const capture = {
            availability: () => adapter.availability(),
            async generate(prompt, opts) {
              const r = await adapter.generate(prompt, opts);
              raw = r;
              return r;
            },
          };
          const out = await new AnswerFlow(capture, rag, PROMPTS[name]).answer(p.q.en, 'en');
          runs.push({
            prompt: name, round, button: p.en, kind: out.kind, reason: out.reason ?? null, detail: out.detail ?? null,
            route: raw?.route ?? null, mode: raw?.mode ?? null, latencyMs: raw?.latencyMs ?? null, online, raw: raw?.text ?? null,
          });
          report();
        }
      }
    }
  } catch (e) {
    $('summary').textContent += `\nstopped: ${e.message}`;
  } finally {
    $('run').disabled = false;
    $('summary').textContent += stop ? '\nstopped by you' : '\nfinished';
  }
});

let rag;
let adapter;
try {
  rag = new Rag(await (await fetch('corpus/cards.jsonl')).text());
  init(await loadFirebaseConfig());
  adapter = makeInferenceAdapter(() => false); // consent off, always
  const status = await onDeviceAvailability();
  $('summary').textContent = `on-device model: ${status}` + (status === 'available' ? '' : ' (not ready: nothing to measure. Reload when it is available.)');
  $('run').disabled = status !== 'available';
} catch (e) {
  $('summary').textContent = `not set up: ${e.message}`;
}
