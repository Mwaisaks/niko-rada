# Niko Rada web companion

The same safety agent as the Android app, in desktop Chrome: an out-of-corpus gate, answers only from 41 verified
cards, numbered steps with citations, and a badge on every answer saying whether it ran **on device** (Chrome's
built-in model) or in the **cloud** (Gemini). The AI runs through **Firebase AI Logic hybrid inference** (JS SDK
13.4.0). Cloud use is off until you allow it.

Plain JavaScript, no build step, no npm install: the Firebase SDK loads as ES modules from Google's CDN. Not hosted:
run it locally (below). The demo video shows the on-device route in desktop Chrome.

| File | Role |
|---|---|
| [`inference.js`](inference.js) | **The only code that calls a model**: Firebase + App Check setup, `getGenerativeModel` with a hybrid `mode`, `inferenceSource` on every reply, on-device model download |
| [`routing.js`](routing.js) | Which mode the app may ask for, given cloud consent (same table as the Android app) |
| [`flow.js`](flow.js) | Gate → route check → one Guide call → strict validation; otherwise verified cards (limited mode) |
| [`network.js`](network.js) | Live connection check. `navigator.onLine` stays true on Linux while e.g. Docker's `docker0` is up, so this confirms it with a small request to gstatic (no question text, cookies or referrer; Google can see the IP address, even with cloud AI off). Runs on every question and every 5 s while the page is visible |
| [`eval.html`](eval.html), [`eval.js`](eval.js) | Runs the six English panic buttons through the real flow with consent off and counts how many model replies pass the validator. Compares the current Guide prompt with a candidate wording that the app doesn't use |
| [`rag.js`](rag.js), [`agent.js`](agent.js) | Retrieval/gate and the Guide prompt and validator, ported from the Dart app |
| [`consent.js`](consent.js) | Cloud consent: off by default, versioned, revocable |
| [`corpus/cards.jsonl`](corpus/cards.jsonl) | Byte-for-byte copy of `assets/corpus/cards.jsonl` (`tool/sync_web_corpus.sh`) |

## Build from source (judges)

You need **your own Firebase project** (free Spark plan is enough). The repo contains no Firebase config or keys.

### 1. Firebase project and web config (≈ 5 min)
1. https://console.firebase.google.com → **Add project** (Analytics not needed).
2. **Build → AI Logic → Get started → Gemini Developer API** (no billing account needed for the free tier).
3. **Project settings (gear) → General → Your apps → Add app → Web (`</>`)**. Any nickname; don't tick Hosting.
   The console then shows a `firebaseConfig` object. You can find it again later under the same app →
   **SDK setup and configuration → Config**.
4. In the repo: `cp web/firebase-config.example.js web/firebase-config.js` (gitignored) and paste the values.
   **Format rules** (the page tells you if one is broken):
   - keep `export const firebaseConfig = { ... };` — the word **`export`** is required;
   - paste only the values: no `import` lines and no `initializeApp()` / `getAnalytics()` calls from the console
     snippet; `measurementId` may stay (it's ignored);
   - leave `recaptchaEnterpriseSiteKey: ''` empty for localhost.
   - You do **not** need `npm install firebase` (the snippet the console suggests); the page loads the SDK from the CDN.

### 2. App Check debug token (only for the cloud route, ≈ 3 min)
Firebase AI Logic rejects cloud requests without App Check. On `localhost` the page uses App Check **debug mode**:
1. Start the page (step 3) and open DevTools → Console. Copy the value after `Firebase App Check debug token:`.
2. Firebase console → **Security → App Check → Apps** → your web app → **⋮ → Manage debug tokens → Add debug token**,
   paste, save. (If the console asks you to register a provider first, register reCAPTCHA Enterprise; on localhost
   it isn't used.)
3. The token stays in that browser profile. Don't commit it or paste it into any file.

The on-device route does not need App Check.

### 3. Run
```bash
cd web
python3 -m http.server 8080 --bind 127.0.0.1
```
Open **http://localhost:8080** in Chrome. Use `localhost` (not `127.0.0.1`), so App Check debug mode switches on.

### 4. On-device inference (optional, needs a capable machine)
Chrome's built-in model runs on desktop Chrome (Linux, macOS 13+, Windows 10+) with about 22 GB free disk and either a
GPU with more than 4 GB VRAM or 16 GB RAM and 4+ CPU cores.
1. `chrome://flags` → search **"Gemma 4"** and **"prompt api"**; enable the built-in AI / Prompt API flags; relaunch.
2. The status strip shows **On-device AI: not downloaded** and a **Get the on-device model** button (also offered on
   English answers shown in limited mode). Click it (Chrome needs a click to start the download). The chip shows
   progress; `chrome://on-device-internals` shows details. The download is several GB.
3. When the strip says **On-device AI ready**, English answers run on-device, even with Wi-Fi off once the page is
   loaded. Kiswahili/Sheng answers use the cloud (with consent), or show the verified Kiswahili cards.

### Route badge
Every answer ends with a badge: **On device** (green), **Cloud** (blue, with the fallback reason when the on-device
model couldn't answer), or **No AI used** (refusals and verified-cards answers). In Kiswahili/Sheng: *Kwenye kifaa*,
*Mtandaoni (cloud)*, *Hakuna AI iliyotumika*.

### What you'll see without any setup
With no `firebase-config.js` the page still opens: the gate, panic buttons and verified cards work, and the strip says
**AI not set up**.

## Tests
```bash
tool/sync_web_corpus.sh            # only after a corpus change
node --test 'web/test/*.test.mjs'  # Node 20+, no dependencies
flutter test test/gate_parity_test.dart test/agent_parity_test.dart   # Dart side of the shared fixtures
```
The shared fixtures (`test/fixtures/gate_parity.json`, `agent_parity.json`) were generated from the Dart code; both
implementations must make the same gate decisions, rankings, prompts and validator verdicts.

## On-device Guide evaluation (30 Nov 2026, `eval.html`, current prompt)
In one run per English panic button, 5 of 6 Guide replies passed the validator. The five took 21.4–37.1 s (median 24.4 s). "Reach My People" was rejected because `[place]`, copied from the card, was read as a citation, so the verified cards were shown instead. Every run was `on_device` / `only_on_device` with cloud consent off, but **the laptop was online**. This isn't an offline test, a reliability rate or a check of medical accuracy.

The app keeps the current prompt. In the same single round, the candidate wording passed 6 of 6, but its Tear Gas
answer dropped the water-flushing step and its Someone Was Grabbed answer dropped plate and badge details, so we
didn't adopt it.

## On-device gate test (owner, Wi-Fi off)
1. Open **http://localhost:8080/probe.html** while online; **Firebase** must say "initialised" and **Chrome model**
   `available`.
2. Turn Wi-Fi off, click **Refresh status** (OFFLINE), mode **ONLY_ON_DEVICE**, **Run**.
3. Pass = green **ON DEVICE** badge, `inferenceSource=on_device`, network OFFLINE, a one-line reply. Don't reload while
   offline.
