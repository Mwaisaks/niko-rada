# Chrome Prompt API test — owner's 16 GB Ubuntu laptop (prepared 27 Nov 2026)

Goal: see whether Chrome on the laptop can run Gemini Nano on-device (`availability` → `'available'`, then a real
`prompt()` reply). This decides whether the web companion (`docs/WEB_COMPANION_PLAN.md`) can show **real on-device**
inference. About 15 minutes plus the model download.

Sources read 27 Nov: https://developer.chrome.com/docs/ai/prompt-api (updated 21 Oct 2026),
https://developer.chrome.com/docs/ai/get-started, https://firebase.google.com/docs/ai-logic/hybrid/web/get-started.
**Confirmed** = on those pages. **Unconfirmed** = not stated there.

## Result so far (29 Nov 2026, owner)
- Chrome **158.0.8127.88**, Ubuntu. With the Prompt API flag enabled, `LanguageModel.availability()` returns
  **`'downloadable'`**. The **"Very Low" performance class did not block it.**
- Next (running now): enable **"Gemma 4 for Built-in AI"**, relaunch, `await nrRun()` to download and get a reply.

### Go/no-go test for the web companion
1. Download finished: `await nrCheck()` prints `availability: available`.
2. **Turn Wi-Fi off** (and unplug Ethernet). Confirm offline, e.g. `navigator.onLine` prints `false`.
3. `await nrRun()` prints a one-line reply such as `tear_gas|high|yes`.
4. Record in section 4: reply verbatim, times, the model shown in `chrome://on-device-internals`.

**Pass** = a reply in step 3 with Wi-Fi off. The web companion still waits for the owner's "go". If "go": hard cutoff
of **4 hours** from the start of web work; no on-device reply in the web page through Firebase AI Logic by then → stop
(PLAN.md Decision log, 29 Nov).

## Update 29 Nov 2026: Chrome 158 and Gemma 4 (read this first)

Owner's report: Chrome **158.0.8127.88** on Ubuntu. Searching `chrome://flags` for "on-device" shows no "Prompt API for
Gemini Nano" flag; a flag says Gemma 4 is used for all built-in AI APIs on this build.

**Which flags to search for.** "on-device" misses them. In `chrome://flags`, search for each of:
- **`Gemma 4`** or **`built-in AI`**: the flag **"Gemma 4 for Built-in AI"** (`#gemma4-for-built-in-ai`). This is the
  one the hackathon FAQ names (quote below). **Confirmed** (Devpost FAQ; third-party: calvin.my, PiunikaWeb, a
  `swissspidy/web-ai-evals` PR, which saw it from Chrome 153/154).
- **`prompt api`**: older names `#prompt-api-for-gemini-nano` and `#prompt-api-for-gemini-nano-multimodal-input` (the
  latter still named in Firebase's web guide). **Unconfirmed** whether either still exists on 158; the Prompt API
  shipped on the web in Chrome 148, so they may be gone.
- **`optimization guide`**: `#optimization-guide-on-device-model`. **Unconfirmed** on 158.
- No source names a "Decisions API" flag. The flag you saw is probably the Gemma 4 flag or a related one
  (**unconfirmed**); note its exact name and text in section 4.

**What model Chrome 158 uses.**
- Chrome's own docs still say Gemini Nano: "The Prompt API uses the Gemini Nano model in Chrome"
  (https://developer.chrome.com/docs/ai/prompt-api, updated 21 Oct 2026). No developer.chrome.com page read mentions
  Gemma. **Confirmed.**
- Third-party sources show Gemma 4 (`gemma4-2b-it`, a ~2.4 GB component) as an opt-in built-in model since about
  Chrome 153/154, behind the flag above. **Confirmed (third-party only).**
- Whether Gemma 4 is the **default** on stable 158, or Nano was retired: **unconfirmed.** No chromestatus entry or
  release note found. With both installed, Google doesn't document which one answers.
- JavaScript cannot ask which model answered. Check **`chrome://on-device-internals` → Model Status** for the installed
  model name and version, and record it in section 4. **Confirmed** (Chrome built-in model management docs).

**Does Firebase AI Logic still report on-device?** Yes, as far as the SDK source shows. The web SDK wraps Chrome's
`LanguageModel`, checks only `availability()`, and sets `inferenceSource: ON_DEVICE` whenever Chrome answers. It never
checks the model's name (`packages/ai/src/methods/chrome-adapter.ts`, `requests/hybrid-helpers.ts` in
`firebase/firebase-js-sdk`, main branch). So a Gemma 4 answer is reported as `on_device`. **Confirmed from source;**
not run by us.

**Would it count for the Web track?** Very likely yes. The Devpost FAQ treats the Gemma 4 flag as how you get
"Gemini Nano 4" in Chrome:
> "How do I enable Gemini Nano 4 in Chrome? It's available through the Chrome Prompt API. In chrome://flags, search for
> "Gemma 4 for Built-in AI" and enable it. On-device inference on web only runs in Chrome versions and devices that
> support Nano."

(https://firebasehybridaihackathon.devpost.com/details/faqs, read 29 Nov.) The rules word the Web track as "Integrating
with Gemini Nano 4 via Firebase AI Logic". **Unconfirmed:** an explicit statement from the organisers that a Gemma 4
answer counts; ask on the Devpost discussion board if the web companion is ever built.

**Also from the FAQ, relevant to Android:** "Gemini Nano 4 runs on many Android devices, including Pixel 10 and 11,
Galaxy S26+, Z Fold8 and Z Flip8." None of the phones we tried (A16, S22 Ultra, S24 Ultra) is on that list.

**What to try on the laptop now:** enable "Gemma 4 for Built-in AI", relaunch, then run section 1 unchanged
(`LanguageModel` API is the same). Expect a ~2.4 GB download (third-party figure). A third-party test saw `create()`
crash (SIGILL) on a 4-core VM with no GPU; real hardware is unknown.

## 0. Before you start
- **Chrome version:** open `chrome://version`. The Prompt API status table lists the web API in **Chrome 148**; the
  Firebase hybrid web page says Chrome Desktop **139+**. Update Chrome to the latest stable first.
- **Requirements (confirmed):** Linux is supported; **22 GB free** on the disk holding the Chrome profile
  (`df -h ~/.config/google-chrome`); either a GPU with **more than 4 GB VRAM** or **16 GB RAM and 4+ cores** (your laptop
  should qualify on the CPU path); an **unmetered** network for the one-time download (not a phone hotspot that Chrome
  sees as metered).
- On 26 Nov `LanguageModel.availability()` already returned `'downloadable'` on this laptop, so the machine is eligible.
- Open a normal **https** page in a regular (not Incognito) window, for example `https://example.com`, then DevTools →
  Console. Don't use `about:blank` or `chrome://` pages: whether the API is exposed there is unconfirmed. The API is
  available to top-level windows and same-origin iframes only (confirmed), not in Web Workers.

## 1. Paste into the Console (one block)

The options object is the **same** for `availability()` and `create()` (the docs require this). English only for input
and output: Chrome accepts `en`, `ja`, `es`, `de`, `fr`; Kiswahili is not on-device.

```js
// Niko Rada — Chrome Prompt API check. Paste into the DevTools Console of an https page.
const NR_OPTS = {
  expectedInputs:  [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

async function nrCheck() {
  if (typeof LanguageModel === 'undefined') {
    console.warn('LanguageModel is undefined: see section 3 of CHROME_PROMPT_API_TEST.md');
    return 'undefined';
  }
  const a = await LanguageModel.availability(NR_OPTS);
  console.log('availability:', a, '| user activation:', navigator.userActivation.isActive);
  return a;
}

// Creates a session (starts the download if needed), sends one single-turn prompt, prints the reply.
async function nrRun() {
  const t0 = performance.now();
  const session = await LanguageModel.create({
    ...NR_OPTS,
    monitor(m) {
      m.addEventListener('downloadprogress', (e) =>
        console.log(`download: ${Math.round(e.loaded * 100)}%`));
    },
  });
  console.log('session ready in', Math.round(performance.now() - t0), 'ms;',
              'context:', `${session.contextUsage}/${session.contextWindow}`);
  const prompt =
    'Classify this message. Reply with ONE line only, in the format type|severity|active.\n' +
    'type is one of: tear_gas, abduction, arrest, checkpoint, network_blackout, medical, surveillance, ' +
    'protest_rights, other. severity is low, medium, high or critical. ' +
    'active is yes or no.\nMessage: "Police are firing tear gas at our street right now and my eyes are burning."';
  const t1 = performance.now();
  const reply = await session.prompt(prompt);
  console.log('reply in', Math.round(performance.now() - t1), 'ms:', JSON.stringify(reply));
  session.destroy();
  return reply;
}

await nrCheck();
```

Then, depending on what `nrCheck()` printed:

| `availability` | What to do |
|---|---|
| `'available'` | Run `await nrRun()`. Done when a reply such as `tear_gas|high|yes` prints. |
| `'downloadable'` | The download needs a **user gesture**. Click anywhere on the page, then *immediately* run `await nrRun()` (or run `document.body.addEventListener('click', () => nrRun(), { once: true })` and click the page). Watch the `download: N%` lines. |
| `'downloading'` | A download is already running. Watch `chrome://on-device-internals`; run `await nrCheck()` every few minutes until `'available'`, then `await nrRun()`. |
| `'unavailable'` | See section 3. |

A user gesture in the page counts; whether typing in the DevTools console counts as one is unconfirmed, which is why
the click handler is the fallback.

**Expected result (pass):** `availability: available`, a `reply in … ms` line with a one-line answer. Record the Chrome
version, the reply, both timings and the `context` line in section 4. Also run it once with Wi-Fi **off** after the
download: a reply then proves it ran on-device.

## 2. Check what Chrome reports
- `chrome://on-device-internals` → **Model Status** (model version, size, download state) and the **Broker State** tab
  (eligibility errors). The getting-started page uses this page for model size and debugging.
- Optional: the "Web AI Studio" extension (https://web-ai.studio/extension) checks hardware eligibility (mentioned by
  Google's getting-started page; not tried).

## 3. If something goes wrong

**`LanguageModel` is undefined**
1. Check `chrome://version`. Below 148 (web API) → update Chrome, restart, retry.
2. Check you are on an **https** page in a normal window (not `about:blank`, Incognito, a `chrome://` page, an
   extension page or a worker).
3. Open `chrome://flags`, search for **`Gemma 4`** first (see the 29 Nov update above), then **`prompt api`**. The Firebase hybrid page asks for
   `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` → **Enabled**; if a plain
   `#prompt-api-for-gemini-nano` flag also exists, enable it too. Relaunch Chrome. (Only the multimodal flag is named in
   the docs read today; any other flag name is **unconfirmed**.)
4. If Chrome is a Snap or Flatpak build or Chromium rather than Google Chrome, install Google Chrome stable from
   google.com (`.deb`). Whether Chromium builds ship the on-device model is unconfirmed.

**`availability` is `'unavailable'`**
1. Make sure both `availability()` and `create()` get **exactly** `NR_OPTS`. A language Chrome doesn't support (for
   example `sw`) makes the session unsupported.
2. `df -h ~/.config/google-chrome`: at least 22 GB free.
3. `chrome://on-device-internals` → Broker State: read the error (performance class, disk, enterprise policy).
4. Restart Chrome fully (`pkill chrome`), open the page, run `await nrCheck()` again. Google's checklist: restart →
   on-device-internals → Broker State → `LanguageModel.availability()` in DevTools → wait and retry.
5. Still unavailable → record the Broker State text in section 4. That means no on-device demo on the laptop; the web
   companion would be cloud-only and isn't worth building.

**`'downloadable'` never moves to downloading**
- Make sure a click happened just before `create()` (`navigator.userActivation.isActive` should print `true`).
- Make sure the network isn't metered (Ubuntu Settings → Wi-Fi → connection → "Metered connection" off).

**`prompt()` throws**
- `QuotaExceededError`: the prompt is too long for the context window (unlikely with this prompt).
- `NotSupportedError` or similar: the options differ between `availability()` and `create()`.

## 4. Results (owner fills in)
| Field | Value |
|---|---|
| Date / time (EAT) | |
| Chrome version (`chrome://version`) | |
| Flags changed (exact names and descriptions, incl. the Gemma 4 / "Decisions" flag) | |
| Built-in model shown in on-device-internals (Gemini Nano version or Gemma 4) | |
| `availability` before / after download | |
| Download time | |
| Model version (on-device-internals) | |
| Reply (verbatim) | |
| Session create time / prompt time | |
| Works with Wi-Fi off after download? (go/no-go) | |
| Performance class (on-device-internals) | Very Low (29 Nov); did not block `'downloadable'` |
| Broker State errors, if any | |
