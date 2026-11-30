// UI wiring and state. No model calls here: the Ask flow reaches the model only through the adapter from
// inference.js. All model and card text is rendered with textContent (never innerHTML).

import { init, loadFirebaseConfig, makeInferenceAdapter, onDeviceAvailability, downloadOnDeviceModel, isReady } from './inference.js';
import { Rag, cardTitle, cardContent } from './rag.js';
import { AnswerFlow, Text, LimitedReason } from './flow.js';
import { ConsentStore, ConsentText } from './consent.js';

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
    contacts: 'Who to contact', online: 'Online', offline: 'Offline',
    badgeDevice: 'On device', badgeCloud: 'Cloud', badgeNone: 'No AI used', fallback: 'Fallback',
    dev: { available: 'On-device AI ready', downloadable: 'On-device AI: not downloaded', downloading: 'On-device AI: downloading',
      unavailable: 'On-device AI: not supported here', 'no-api': 'On-device AI: not in this browser',
      unknown: 'On-device AI: checking…' },
    devOther: 'On-device AI', cloudOn: 'Cloud AI: on', cloudOff: 'Cloud AI: off', notSetUp: 'AI not set up',
    getModel: 'Get the on-device model', gettingModel: 'Downloading on-device model', allowCloud: 'Review and allow cloud AI',
    modelReady: 'On-device model ready. Ask again.' },
  sw: { tagline: 'Msaidizi wa usalama — mwongozo uliothibitishwa, hata bila mtandao', panic: 'Chagua hali yako:',
    ask: 'Au eleza hali', askBtn: 'Uliza', placeholder: 'mf. machozi ya kutoa karibu nami', emergency: 'Dharura',
    thinking: 'Inakagua maktaba iliyothibitishwa…', steps: 'Cha kufanya', sources: 'Vyanzo vilivyothibitishwa',
    contacts: 'Wasiliana na', online: 'Mtandaoni', offline: 'Nje ya mtandao',
    badgeDevice: 'Kwenye kifaa', badgeCloud: 'Mtandaoni (cloud)', badgeNone: 'Hakuna AI iliyotumika', fallback: 'Sababu',
    dev: { available: 'AI ya kifaa iko tayari', downloadable: 'AI ya kifaa: haijapakuliwa', downloading: 'AI ya kifaa: inapakuliwa',
      unavailable: 'AI ya kifaa: haiwezekani hapa', 'no-api': 'AI ya kifaa: haipo kwenye kivinjari hiki',
      unknown: 'AI ya kifaa: inakagua…' },
    devOther: 'AI ya kifaa', cloudOn: 'AI ya mtandaoni: imewashwa', cloudOff: 'AI ya mtandaoni: imezimwa',
    notSetUp: 'AI haijawekwa', getModel: 'Pakua AI ya kifaa', gettingModel: 'Inapakua AI ya kifaa',
    allowCloud: 'Kagua na ruhusu AI ya mtandaoni', modelReady: 'AI ya kifaa iko tayari. Uliza tena.' },
};
UI.sheng = { ...UI.sw, tagline: 'Safety msaidizi — verified guidance, hata bila net', panic: 'Chagua situation:' };

const state = {
  lang: 'en',
  devStatus: 'unknown', // Chrome's LanguageModel.availability()
  downloadPct: null,
  consent: new ConsentStore(), // cloud consent: off by default, revocable, read on every model call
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

  const cloud = $('st-cloud');
  const on = state.consent.granted;
  cloud.className = `chip switch ${on ? 'ok' : ''}`;
  cloud.setAttribute('aria-pressed', String(on));
  cloud.textContent = !isReady() ? t('notSetUp') : on ? t('cloudOn') : t('cloudOff');
  cloud.title = on ? 'Cloud AI is allowed. Click to turn it off.' : 'Cloud AI is off. Click to review and allow it.';

  const dev = $('st-device');
  const s = await onDeviceAvailability();
  state.devStatus = s;
  let label = t('dev')[s] ?? `${t('devOther')}: ${s}`;
  if (s === 'downloading' && state.downloadPct !== null) label += ` ${state.downloadPct}%`;
  dev.className = `chip ${s === 'available' ? 'ok' : 'warn'}`;
  dev.textContent = label;
  // "Get the on-device model": only when Chrome can download it, we're online, and Firebase is set up.
  const get = $('st-get');
  get.hidden = !(isReady() && navigator.onLine && (s === 'downloadable' || s === 'downloading'));
  get.disabled = s === 'downloading' || state.downloadPct !== null;
  get.textContent = get.disabled ? t('gettingModel') : t('getModel');
}

/** Starts Chrome's on-device model download (needs this click) and polls until Chrome reports it available. */
async function getOnDeviceModel() {
  if (!isReady() || state.downloadPct !== null) return;
  state.downloadPct = 0;
  refreshStatus();
  try {
    await downloadOnDeviceModel((f) => {
      state.downloadPct = Math.min(100, Math.round(f * 100));
      refreshStatus();
    });
  } catch (e) {
    console.warn('[NikoRada] on-device model download failed', e);
    state.downloadPct = null;
    refreshStatus();
    return;
  }
  // initializeDeviceModel() starts the download and returns; poll Chrome's own status until it is ready.
  for (let i = 0; i < 360; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    if ((await onDeviceAvailability()) === 'available') break;
  }
  state.downloadPct = null;
  await refreshStatus();
  if (state.devStatus === 'available') {
    const banner = document.querySelector('#answer .banner');
    if (banner) banner.append(el('p', { className: 'banner-note', textContent: t('modelReady') }));
  }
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
  if (out.route === 'on_device') line.append(el('span', { className: 'badge on_device', textContent: t('badgeDevice') }));
  else if (out.route === 'in_cloud') line.append(el('span', { className: 'badge in_cloud', textContent: t('badgeCloud') }));
  else line.append(el('span', { className: 'badge none', textContent: t('badgeNone') }));
  if (out.fallbackReason) line.append(el('span', { textContent: `${t('fallback')}: ${out.fallbackReason}` }));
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
    el('div', { className: 'banner' }, Text.limitedBanner(out.reason, state.lang), limitedActions(out.reason, query)),
    ...out.cards.map((c, i) => sourceBlock(c, i === 0)), routeLine({ route: null }));
  box.replaceChildren(main, contactsCard(out.contacts));
}

/** What the user can do about a limited answer: get the on-device model, and/or allow the cloud (with consent). */
function limitedActions(reason, query) {
  const actions = [];
  const canDownload = isReady() && navigator.onLine && state.devStatus === 'downloadable' && state.lang === 'en';
  if (canDownload && (reason === LimitedReason.noConsent || reason === LimitedReason.noRoute)) {
    const g = el('button', { className: 'btn small ghost', type: 'button', textContent: t('getModel') });
    g.addEventListener('click', () => { g.disabled = true; g.textContent = t('gettingModel'); getOnDeviceModel(); });
    actions.push(g);
  }
  if (reason === LimitedReason.noConsent && isReady()) {
    const b = el('button', { className: 'btn small', type: 'button', textContent: t('allowCloud') });
    b.addEventListener('click', async () => { if (await openConsent()) ask(query); });
    actions.push(b);
  }
  return actions.length ? el('div', { className: 'banner-actions' }, ...actions) : null;
}

// ---------------------------------------------------------------------------
// Consent sheet
// ---------------------------------------------------------------------------
/** Shows the consent sheet; resolves true if the user allowed cloud AI. Default action is "Not now". */
function openConsent() {
  const d = $('consent');
  const tx = ConsentText[state.lang === 'en' ? 'en' : 'sw'];
  $('consent-title').textContent = tx.title;
  $('consent-points').replaceChildren(...tx.points.map((p) => el('li', { textContent: p })));
  $('consent-allow').textContent = tx.allow;
  $('consent-decline').textContent = tx.decline;
  return new Promise((resolve) => {
    d.returnValue = 'decline';
    d.addEventListener('close', () => {
      const allowed = d.returnValue === 'allow';
      if (allowed) state.consent.grant();
      resolve(allowed);
    }, { once: true });
    d.showModal();
    $('consent-decline').focus();
  });
}

$('st-get').addEventListener('click', getOnDeviceModel);
$('st-cloud').addEventListener('click', async () => {
  if (!isReady()) return;
  if (state.consent.granted) state.consent.revoke(); // revoking needs no confirmation and applies to the next request
  else await openConsent();
});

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
setInterval(() => { if (!document.hidden) refreshStatus(); }, 15000);
addEventListener('offline', refreshStatus);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------
async function start() {
  const res = await fetch('corpus/cards.jsonl');
  state.rag = new Rag(await res.text());
  try {
    init(await loadFirebaseConfig());
  } catch (e) {
    console.warn('[NikoRada] Firebase not set up; the app runs with verified cards only.', e);
  }
  state.flow = new AnswerFlow(makeInferenceAdapter(() => state.consent.granted), state.rag);
  state.consent.onChange(refreshStatus);
  applyLanguage();
}

start();
