import { checkOnline } from './network.js';
import { init, loadFirebaseConfig, onDeviceAvailability, downloadOnDeviceModel, generate } from './inference.js';

const $ = (id) => document.getElementById(id);

// Same shape as the Android Triage prompt: one line, type|severity|active.
$('prompt').value =
  'Classify this message. Reply with ONE line only, in the format type|severity|active.\n' +
  'type is one of: tear_gas, abduction, arrest, checkpoint, network_blackout, medical, surveillance, protest_rights, other. ' +
  'severity is low, medium, high or critical. active is yes or no.\n' +
  'Message: There is tear gas near us and my eyes are burning, what do I do?';

let ready = false;

async function loadConfig() {
  try {
    const firebaseConfig = await loadFirebaseConfig();
    init(firebaseConfig);
    ready = true;
    $('fb').textContent = `initialised (project ${firebaseConfig.projectId})`;
  } catch (e) {
    $('fb').replaceChildren(Object.assign(document.createElement('span'), { className: 'err', textContent: `not set up: ${e.message}` }));
    console.error(e);
  }
}

let netCheck = 0; // only the newest check may write the line
async function refreshNet() {
  const id = ++netCheck;
  const online = await checkOnline();
  if (id === netCheck) $('net').textContent = online ? 'online' : 'OFFLINE';
  return online;
}

async function refresh() {
  refreshNet();
  $('avail').textContent = await onDeviceAvailability();
}

$('refresh').addEventListener('click', refresh);
addEventListener('online', refresh);
addEventListener('offline', refresh);

$('download').addEventListener('click', async () => {
  if (!ready) return;
  $('download').disabled = true;
  $('dl').textContent = 'starting…';
  try {
    await downloadOnDeviceModel((f) => { $('dl').textContent = `${Math.round(f * 100)}%`; });
    $('dl').textContent = 'requested';
  } catch (e) {
    $('dl').innerHTML = `<span class="err">${e.code || ''} ${e.message}</span>`;
  } finally {
    $('download').disabled = false;
    refresh();
  }
});

$('run').addEventListener('click', async () => {
  if (!ready) return;
  const out = $('out');
  out.textContent = 'running…';
  $('run').disabled = true;
  const online = await refreshNet(); // at the moment of the request
  try {
    const r = await generate($('prompt').value, $('mode').value);
    const label = r.route === 'on_device' ? 'ON DEVICE' : r.route === 'in_cloud' ? 'CLOUD' : String(r.route);
    out.innerHTML = '';
    const badge = document.createElement('span');
    badge.className = `badge ${r.route}`;
    badge.textContent = label;
    const meta = document.createElement('p');
    meta.textContent = `inferenceSource=${r.route} · mode=${r.mode} · ${r.latencyMs} ms · network ${online ? 'online' : 'OFFLINE'} · ${new Date().toLocaleTimeString()}`;
    const pre = document.createElement('pre');
    pre.textContent = r.text;
    out.append(badge, meta, pre);
    console.log('[NikoRada probe]', { ...r, online });
  } catch (e) {
    out.innerHTML = '';
    const p = document.createElement('p');
    p.className = 'err';
    p.textContent = `${e.code || e.name}: ${e.message}`;
    out.append(p);
    console.error(e);
  } finally {
    $('run').disabled = false;
    refresh();
  }
});

setInterval(() => { if (!document.hidden) refreshNet(); }, 5000);

await loadConfig();
await refresh();
