# Niko Rada web companion (work in progress, branch `feat/web-companion`)

Plain JavaScript, no build step. Firebase AI Logic JS SDK **13.4.0** loaded as ES modules from gstatic. All model calls
go through [`inference.js`](inference.js), using hybrid inference: Chrome's built-in on-device model or Gemini in the
cloud. Plan: [`docs/WEB_COMPANION_PLAN.md`](../docs/WEB_COMPANION_PLAN.md).

## One-time setup (owner)

1. **Register a web app** in the same Firebase project as the Android app:
   Firebase console → **Project settings → General → Your apps → Add app → Web** (`</>`). Nickname e.g.
   "Niko Rada web". Don't tick Hosting. Copy the `firebaseConfig` object it shows.
2. `cp web/firebase-config.example.js web/firebase-config.js` and paste the values in. The real file is gitignored.
3. **App Check for the web app (localhost):** Firebase console → **Security → App Check → Apps** → the web app →
   open its **⋮ menu → Manage debug tokens**. If the console asks you to register a provider first, register
   **reCAPTCHA Enterprise** (on localhost the page uses debug mode, so that key isn't used yet). Then:
   - Start the page (below), open DevTools → Console, and copy the line
     `Firebase App Check debug token: …`.
   - App Check → Apps → web app → **⋮ → Manage debug tokens → Add debug token**, paste it, save.
   - The token stays in this browser's storage. **Never paste it into a file or a commit.**
   - Only the cloud route needs App Check. The on-device gate test (below) works without it.
4. Chrome: `chrome://flags` → "Gemma 4 for Built-in AI" / Prompt API flags as in
   [`docs/CHROME_PROMPT_API_TEST.md`](../docs/CHROME_PROMPT_API_TEST.md); the model is already downloaded on your laptop.

## Run locally

```bash
cd web && python3 -m http.server 8080 --bind 127.0.0.1
```

Open **http://localhost:8080/probe.html** in Chrome (`localhost` counts as a secure context; use `localhost`, not
`127.0.0.1`, so App Check debug mode switches on).

## Task 1 gate test: on-device reply with Wi-Fi off

1. Open `probe.html` **while online** (the SDK modules load from gstatic and stay in memory).
2. Check: **Firebase** says "initialised", **Chrome model** says `available`. If `downloadable`, click
   **Get the on-device model** and wait.
3. **Turn Wi-Fi off** (and unplug Ethernet). **Network** should say `OFFLINE` (click Refresh status).
4. Mode **ONLY_ON_DEVICE**, click **Run**.
5. **Pass** = a green **ON DEVICE** badge, `inferenceSource=on_device`, network `OFFLINE`, and a one-line reply.
   Don't reload the page while offline (the SDK would fail to load).
6. Send me: the badge, the meta line and the reply text (or a screenshot), plus any red error text.

Optional, back online: mode **PREFER_ON_DEVICE** should still answer on-device; **ONLY_IN_CLOUD** needs the App
Check debug token registered and shows a blue **CLOUD** badge.
