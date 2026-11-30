// UI wiring and state. No model calls here: the Ask flow reaches the model only through the adapter from
// inference.js. All model and card text is rendered with textContent (never innerHTML).

import { init, makeInferenceAdapter, onDeviceAvailability, isReady } from './inference.js';
import { Rag, cardTitle, cardContent } from './rag.js';
import { AnswerFlow, Text } from './flow.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const n = Object.assign(document.createElement(tag), props);
  for (const c of children) if (c !== null && c !== undefined) n.append(c);
  return n;
};

const PANIC = [
  { emoji: '😤', en: 'Tear Gas', sw: 'Machozi ya kutoa', sheng: 'Tear Gas!',
    q: { en: 'There is tear gas. What do I do right now?', sw: 'Kuna machozi ya kutoa. Nifanye nini?', sheng: 'Kuna tear gas hapa. Nisaidie!' } },
  { emoji: '🏃', en: 'Being Followed', sw: 'Ninafuatwa', sheng: 'Ninafuatwa!',
    q: { en: 'I am being followed. How do I get to safety?', sw: 'Ninafuatwa. Nitoroje?', sheng: 'Kuna mtu ananifuata. Help!' } },
  { emoji: '🚗', en: 'Someone Was Grabbed', sw: 'Alikamatwa', sheng: 'Walichukua mtu!',
    q: { en: 'I witnessed someone being forced into a vehicle. What should I do?', sw: 'Nimeona mtu akilazimishwa kwenye gari. Nifanye nini?', sheng: 'Nimeona mtu wakimchukua forcefully kwenye gari. Saidie!' } },
  { emoji: '📵', en: 'Reach My People', sw: 'Fikia watu wangu', sheng: 'Niwasiliane na watu wangu',
    q: { en: 'The network is down. How can I reach my family and contacts?', sw: 'Mtandao umezimwa. Ninawezaje kuwasiliana na familia yangu?', sheng: 'Net imekufa. Naeza kureach familia yangu aje?' } },
  { emoji: '📱', en: 'Prepare My Phone', sw: 'Andaa simu yangu', sheng: 'Set up simu yangu',
    q: { en: 'How do I prepare my phone for safety at a protest?', sw: 'Niandae simu yangu ili niwe salama maandamano.', sheng: 'Niandae simu yangu properly kwa safety.' } },
  { emoji: '⚖️', en: 'My Rights', sw: 'Haki zangu', sheng: 'Rights zangu',
    q: { en: 'What are my rights if I am stopped or arrested?', sw: 'Haki zangu ni zipi nikizuiwa au kukamatwa?', sheng: 'Rights zangu ni zipi nikichukuliwa na polisi?' } },
];

const UI = {
  en: { tagline: 'Safety companion — verified guidance, even offline', panic: "What's happening:", ask: 'Or describe it',
    askBtn: 'Ask', placeholder: 'e.g. tear gas near me, my eyes are burning', emergency: 'Emergency',
    thinking: 'Checking the verified library…', steps: 'What to do', sources: 'Verified sources',
    contacts: 'Who to contact', online: 'Online', offline: 'Offline' },
  sw: { tagline: 'Msaidizi wa usalama — mwongozo uliothibitishwa, hata bila mtandao', panic: 'Chagua hali yako:',
    ask: 'Au eleza hali', askBtn: 'Uliza', placeholder: 'mf. machozi ya kutoa karibu nami', emergency: 'Dharura',
    thinking: 'Inakagua maktaba iliyothibitishwa…', steps: 'Cha kufanya', sources: 'Vyanzo vilivyothibitishwa',
    contacts: 'Wasiliana na', online: 'Mtandaoni', offline: 'Nje ya mtandao' },
};
UI.sheng = { ...UI.sw, tagline: 'Safety msaidizi — verified guidance, hata bila net', panic: 'Chagua situation:' };

const state = {
  lang: 'en',
  consent: false, // cloud consent: off by default (consent sheet comes in a later task)
  rag: null,
  flow: null,
};

function t(key) {
  return UI[state.lang][key];
}

// ---------------------------------------------------------------------------
// Status strip
// ---------------------------------------------------------------------------
async function refreshStatus() {
  const online = navigator.onLine;
  const net = $('st-net');
  net.className = `chip ${online ? 'ok' : 'warn'}`;
  net.textContent = online ? t('online') : t('offline');

  const dev = $('st-device');
  const s = await onDeviceAvailability();
  const label = {
    available: 'On-device AI ready', downloadable: 'On-device AI: not downloaded', downloading: 'On-device AI: downloading',
    unavailable: 'On-device AI: not supported', 'no-api': 'On-device AI: not in this browser',
  }[s] ?? `On-device AI: ${s}`;
  dev.className = `chip ${s === 'available' ? 'ok' : 'warn'}`;
  dev.textContent = label;

  const cloud = $('st-cloud');
  cloud.className = `chip ${state.consent ? 'ok' : ''}`;
  cloud.textContent = !isReady() ? 'AI not set up' : state.consent ? 'Cloud AI: allowed' : 'Cloud AI: off';
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function applyLanguage() {
  document.documentElement.lang = state.lang === 'en' ? 'en' : 'sw';
  $('tagline').textContent = t('tagline');
  $('panic-title').textContent = t('panic');
  $('ask-label').textContent = t('ask');
  $('ask-btn').textContent = t('askBtn');
  $('q').placeholder = t('placeholder');
  $('em-label').textContent = t('emergency');
  $('disclaimer').textContent = Text.disclaimer(state.lang);
  const grid = $('panic');
  grid.replaceChildren(
    ...PANIC.map((p) => {
      const b = el('button', { className: 'panic', type: 'button' },
        el('span', { className: 'emoji', textContent: p.emoji, ariaHidden: 'true' }),
        el('span', { className: 'label', textContent: p[state.lang] }));
      b.addEventListener('click', () => ask(p.q[state.lang]));
      return b;
    }),
  );
  refreshStatus();
}

function stepItem(step, i) {
  // "1. Move upwind. [teargas-001]" → number bubble, text, citation chips linking to the source below.
  const body = step.replace(/^\s*\d+[.)]\s+/, '');
  const ids = [...body.matchAll(/\[([a-z0-9][a-z0-9-]*)\]/g)].map((m) => m[1]);
  const text = body.replace(/\s*\[[a-z0-9][a-z0-9-]*\]/g, '').trim();
  const p = el('div', {}, text);
  for (const id of ids) p.append(el('a', { className: 'cite', href: `#src-${id}`, textContent: id }));
  return el('li', {}, el('span', { className: 'n', textContent: String(i + 1) }), p);
}

function sourceBlock(card, open = false) {
  const d = el('details', { className: 'source', id: `src-${card.id}`, open });
  d.append(
    el('summary', {}, cardTitle(card, state.lang), ' ', el('span', { className: 'verified-tag', textContent: '✓ verified' })),
    el('p', { className: 'source-text', textContent: cardContent(card, state.lang) }),
    el('p', { className: 'source-link' }, `${card.source} · `,
      el('a', { href: card.source_url, target: '_blank', rel: 'noopener noreferrer', textContent: card.id })),
  );
  return d;
}

function routeLine(out) {
  const line = el('div', { className: 'route-line' });
  if (out.route === 'on_device') line.append(el('span', { className: 'badge on_device', textContent: 'On device' }));
  else if (out.route === 'in_cloud') line.append(el('span', { className: 'badge in_cloud', textContent: 'Cloud' }));
  else line.append(el('span', { className: 'badge none', textContent: 'No AI used' }));
  if (out.fallbackReason) line.append(el('span', { textContent: `Fallback: ${out.fallbackReason}` }));
  if (out.latencyMs !== undefined) line.append(el('span', { textContent: `${out.latencyMs} ms` }));
  return line;
}

function render(query, out) {
  const box = $('answer');
  const echo = el('p', { className: 'query-echo', textContent: `“${query}”` });
  if (out.kind === 'refused') {
    box.replaceChildren(
      el('div', { className: 'card' }, echo,
        el('div', { className: 'banner danger', textContent: Text.refusal(state.lang) }),
        routeLine({ route: null })),
      contactsCard(out.contacts),
    );
    return;
  }
  if (out.kind === 'guided') {
    const main = el('div', { className: 'card' }, echo, el('h3', { textContent: t('steps') }),
      el('ol', { className: 'steps' }, ...out.steps.map(stepItem)), routeLine(out));
    const sources = el('div', { className: 'card' }, el('h3', { textContent: t('sources') }),
      ...out.cards.map((c) => sourceBlock(c)));
    box.replaceChildren(main, sources, contactsCard(out.contacts));
    return;
  }
  // limited: verified cards verbatim, no generated text
  const main = el('div', { className: 'card' }, echo,
    el('div', { className: 'banner', textContent: Text.limitedBanner(out.reason, state.lang) }),
    ...out.cards.map((c, i) => sourceBlock(c, i === 0)), routeLine({ route: null }));
  box.replaceChildren(main, contactsCard(out.contacts));
}

function contactsCard(contacts) {
  return el('div', { className: 'card' }, el('h3', { textContent: t('contacts') }),
    ...contacts.map((c, i) => sourceBlock(c, i === 0)));
}

// ---------------------------------------------------------------------------
// Ask
// ---------------------------------------------------------------------------
let busy = false;
async function ask(query) {
  if (busy || !state.flow) return;
  busy = true;
  $('ask-btn').disabled = true;
  $('q').value = query;
  $('answer').replaceChildren(el('div', { className: 'card' }, el('span', { className: 'spinner' }), t('thinking')));
  try {
    const out = await state.flow.answer(query, state.lang);
    console.log('[NikoRada] answer', { kind: out.kind, reason: out.reason, route: out.route, detail: out.detail });
    render(query, out);
  } finally {
    busy = false;
    $('ask-btn').disabled = false;
    refreshStatus();
  }
}

$('ask').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('q').value.trim();
  if (q) ask(q);
});
$('lang').addEventListener('change', (e) => {
  state.lang = e.target.value;
  applyLanguage();
});
addEventListener('online', refreshStatus);
addEventListener('offline', refreshStatus);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
async function start() {
  const res = await fetch('corpus/cards.jsonl');
  state.rag = new Rag(await res.text());
  try {
    const { firebaseConfig } = await import('./firebase-config.js');
    init(firebaseConfig);
  } catch (e) {
    console.warn('[NikoRada] Firebase not set up; the app runs with verified cards only.', e);
  }
  state.flow = new AnswerFlow(makeInferenceAdapter(() => state.consent), state.rag);
  applyLanguage();
}

start();
