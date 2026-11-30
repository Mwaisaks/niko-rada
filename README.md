# Niko Rada

**A crisis-safety guide for Kenya that keeps working when the network is cut.**

Niko Rada is an Android app (Flutter + Kotlin) that answers urgent safety questions (tear gas, an arrest, an abduction,
someone bleeding, a phone being searched) with short, cited steps drawn only from 41 verified knowledge cards in
English and Kiswahili. Its AI runs through **Firebase AI Logic hybrid inference**: Gemini Nano on the phone when the
phone supports it, Gemini in the cloud when it doesn't and the user has agreed to it. With neither available, the
app still shows the verified cards and emergency contacts.

A **web companion** ([`web/`](web/)) runs the same agent in desktop Chrome, where Firebase AI Logic uses Chrome's
built-in on-device model or Gemini in the cloud.

"Niko Rada" is Kiswahili-Sheng for "I'm alert / stay alert".

Built for **#BuildHybridAI 2026** (Android + Web). License: [Apache-2.0](LICENSE).

---

## Why

- **The network goes dark.** On 25 June 2024, "connectivity dropped nationwide by nearly 40% across at least 20
  networks according to measurements from IODA and Cloudflare" ([Access Now](https://www.accessnow.org/press-release/kenya-protests-internet-shutdown/), 25 June 2024).
- **People are taken.** Enforced disappearances "increased by 450% from 10 cases in 2023 to 55 in 2024"
  ([Missing Voices Annual Report 2024](https://ke.boell.org/sites/default/files/2025-05/missing-voices-2024-annual-report-2024_compressed-3.pdf), Table 1).
- **The next test is scheduled.** For Kenya's August 2027 general elections, the Kofi Annan Foundation's Electoral
  Vulnerability Index puts the predicted probability of electoral violence above 80%: 84.1% in its
  [Kenya country analysis](https://www.kofiannanfoundation.org/wp-content/uploads/2026/06/Kenya-Country-Analysis-Electoral-Vulnerability-Index-2026-2027.pdf)
  and 81.6% in its [all-countries table](https://www.kofiannanfoundation.org/wp-content/uploads/2026/06/2026-2027-Electoral-Vulnerability-Index_all-countries.pdf)
  (both June 2026).
- **The stakes are high.** The Waki Commission's report "documents … 1,133 deaths as a result of the
  post-election violence" of 2007–08 ([ICTJ, 2009](https://www.ictj.org/sites/default/files/ICTJ-Kenya-Truth-Accountability-2009-English.pdf)).

The moments when someone most needs clear safety guidance are the moments a cloud-only app stops working. Niko Rada is
designed to assume the network is down:

- **On-device first.** Crisis questions are private. By default, your questions aren't sent to cloud AI.
- **Cloud only with consent.** On phones without Gemini Nano, the user can opt in to cloud Gemini. Consent is off by
  default, explained in plain language, and revocable in Settings.
- **Grounded, never improvised.** Answers come from vetted cards (ICRC, EFF Surveillance Self-Defense, Kenya Red
  Cross, KHRC, LSK, IMLU, Amnesty Kenya, KNCHR, Missing Voices), with citations. Phone numbers come only from those
  cards, never from model output. Sources: [`assets/corpus/SOURCES.md`](assets/corpus/SOURCES.md).

## How Firebase AI Logic hybrid inference is used

```
Flutter UI (Ask / Actions / Log)
   │
   ▼
Dart agent loop  ── lib/agent/
   Gate (out-of-corpus refusal, before any model)
   → Triage   (1 model call: type | severity | active?)
   → Retrieve (pure Dart, top 2 cards, no model)
   → Guide    (1 model call: numbered steps citing card ids, strict output checks)
   → Branch   (1 model call, active incidents only: structured report for the Log tab)
   │
   ▼
InferenceService ── lib/inference/hybrid_inference_service.dart   (applies cloud consent → inference mode)
   │  MethodChannel "niko_rada/hybrid_inference"
   ▼
HybridInferencePlugin.kt  (the only code that calls a model)
   Firebase.ai(GenerativeBackend.googleAI()).generativeModel(…, onDeviceConfig = OnDeviceConfig(mode))
   │
   ├── Gemini Nano on-device   (firebase-ai-ondevice → ML Kit Prompt API)
   └── Gemini in the cloud     (gemini-3.5-flash-lite)
```

The routing between Nano and the cloud is done by the Firebase SDK (`InferenceMode`), not by hand-written fallback code.
The app only decides which mode it is allowed to ask for:

| Situation | Mode sent to Firebase | What the user sees |
|---|---|---|
| English, cloud consent given | `PREFER_ON_DEVICE` | Nano if available, otherwise cloud; badge says which, and why on fallback |
| English, no cloud consent | `ONLY_ON_DEVICE` | Nano, or limited mode if the phone has no Nano |
| Kiswahili / Sheng, consent given, online | `ONLY_IN_CLOUD` | Cloud answer (Nano is validated for English only) |
| Kiswahili / Sheng, no consent or offline | no call | Limited mode with the verified Kiswahili card text |
| Offline, no Nano | no call | **Limited mode**: verified cards + emergency contacts, no AI |
| Cloud error, quota, invalid reply | — | Limited mode, reason shown |

Before each answer the app runs a pre-flight availability check (`checkStatus()`, connectivity, consent), so a phone
with no usable route goes straight to limited mode without a failed call.

Every model step is a **single-turn** call with a compact prompt (Nano limits: ~4,000-token requests, ≤256-token
replies, foreground only). There are no reused chat sessions.

Where to look:
- [`android/app/src/main/kotlin/com/nikorada/niko_rada/HybridInferencePlugin.kt`](android/app/src/main/kotlin/com/nikorada/niko_rada/HybridInferencePlugin.kt):
  Firebase AI Logic + App Check setup, `status` / `download` / `generate`, the route (`ON_DEVICE` / `IN_CLOUD`) and the
  fallback reason returned with every reply.
- [`lib/inference/hybrid_inference_service.dart`](lib/inference/hybrid_inference_service.dart): consent → mode, error mapping.
- [`lib/agent/answer_flow.dart`](lib/agent/answer_flow.dart): pre-flight route check, Guide, limited mode.
- [`lib/agent/triage.dart`](lib/agent/triage.dart), [`guide.dart`](lib/agent/guide.dart), [`branch.dart`](lib/agent/branch.dart): prompts and strict parsers.
- [`lib/ui/route_status.dart`](lib/ui/route_status.dart): the route strip and per-answer badge.

## Language design

Google validates on-device Gemini Nano for English and Korean only. So Nano does short, English-friendly work (triage,
picking steps from a card, structuring a report), and Kiswahili users see the **verified Kiswahili card text** rather
than Kiswahili generated on the phone; free-form Kiswahili/Sheng answers go to the cloud, with consent. We saw why this matters during testing: asked an ungrounded question in Sheng,
the cloud model replied in Kiswahili and called tear gas "machozi ya pilipili" ("pepper tears"), which is wrong.

## On the phone (no model call)

- **My people:** up to 3 trusted contacts the user types in. Call opens the dialer and Text opens the SMS app with an
  editable draft; nothing is called or sent automatically. They are never sent to a model, logged or put in reports.
- **Log:** text the AI didn't use (refused or not an active incident) can be saved as written. Edits are kept.
- **Read the full verified card** under each cited source on a guided answer.
- **Back** returns to the previous tab, then exits.
- **Backup is off**, and all app data is excluded from cloud backup and device transfer. The app doesn't add its own
  encryption to stored data, and anyone who can open the app can see it.

## Safety design

- **Gate before the model.** Questions that don't match the corpus are refused before any model sees them, and the
  emergency contacts card is shown instead.
- **Output checks on every Guide reply:** each step must cite a retrieved card and share content with it; links, e-mail
  addresses, handles, echoed prompt text or injected instructions are rejected; at most 5 steps; uncited prose dropped.
- **Numbers only from the corpus.** Tap-to-call buttons are parsed verbatim from the cited card; the app opens the
  dialer, it never places calls itself.
- **Branch reports** (Log tab) reject any phone number or link that isn't in the user's own account of events, and are
  stored on the phone only.
- **Tests:** 433 Dart tests (`flutter test`) and 151 web tests (`node --test 'web/test/*.test.mjs'`) passing, including routing (supported / unsupported / offline / cloud error / consent
  denied), the retrieval gate (in-corpus and off-topic in EN/SW/Sheng) and a 37-case prompt-injection suite.
  Coverage map: [`docs/TEST_MATRIX.md`](docs/TEST_MATRIX.md).

## Install

**APK:** see [Releases](https://github.com/Mwaisaks/niko-rada/releases). Android 8.0+ (minSdk 26). On-device inference needs a
phone on the [ML Kit GenAI supported-device list](https://developers.google.com/ml-kit/genai); other phones use the cloud
route after consent, or limited mode.

## Web companion (desktop Chrome)

[`web/`](web/) is plain JavaScript with the Firebase AI Logic JS SDK (13.4.0) and the same hybrid design: on-device
(Chrome's built-in model, Prompt API) when available, cloud Gemini only with consent, verified cards otherwise. It is
not hosted; [`web/README.md`](web/README.md) has build-from-source steps (your own Firebase web app config, an App
Check debug token for the cloud route, Chrome requirements for on-device).

- [`web/inference.js`](web/inference.js) is the only code that calls a model (`getGenerativeModel` with a hybrid
  `mode`; the route badge reads `response.inferenceSource`).
- The gate, Guide prompt and validator are ports of the Dart code, pinned by shared fixtures generated from the Dart
  implementation ([`test/fixtures/gate_parity.json`](test/fixtures/gate_parity.json),
  [`agent_parity.json`](test/fixtures/agent_parity.json)) and checked by both test suites. The corpus is copied
  byte-for-byte (hash-checked).
- `navigator.onLine` can be wrong, so [`web/network.js`](web/network.js) confirms the connection with a small request to
  the Firebase SDK's host (gstatic): on every question and every few seconds while the page is open. It sends no
  question text, cookies or referrer, but Google can see the device's IP address, even with cloud AI off.
- Not in the web companion: Triage, the Log tab (Branch) and hosting.

## Build from source

The repo contains **no Firebase config or secrets**. You need your own Firebase project.

1. Install Flutter (stable) and the Android SDK (platform 36).
2. Create a Firebase project → **AI Logic** → get started with the **Gemini Developer API**.
3. Add an Android app with package name `com.nikorada.niko_rada` and put its `google-services.json` in `android/app/`
   (gitignored; [`google-services.json.example`](android/app/google-services.json.example) shows the shape).
4. **App Check** (required by Firebase AI Logic): register the app, then App Check → Apps → ⋮ → **Manage debug tokens**
   → create a token.
5. Put the token in `android/local.properties` (gitignored) as `nikoRada.appCheckDebugToken=<token>`, or export
   `NIKO_RADA_APP_CHECK_DEBUG_TOKEN`.
6. Build and install:
   ```bash
   flutter pub get
   flutter build apk --debug
   adb install -r build/app/outputs/flutter-apk/app-debug.apk
   ```
   A release-mode build that still accepts the App Check debug token (what we ship to judges):
   `NIKO_RADA_JUDGE_BUILD=true flutter build apk --release`.

Without steps 2–5 the app still runs, reports "AI not set up", and works in limited mode.

## Built during the hackathon window

The pre-window app (commit [`c745a39`](https://github.com/Mwaisaks/niko-rada/tree/c745a39)) ran Gemma 4 E2B through
`flutter_gemma`, had Retrieve + Guide only, and on-device generation had never been verified on a phone. During the
window (23–30 Nov 2026; `git log c745a39..HEAD`, `git diff --stat c745a39..HEAD`):

- **Replaced the AI layer** with Firebase AI Logic hybrid inference: Kotlin plugin over `firebase-ai` +
  `firebase-ai-ondevice`, MethodChannel, Dart `InferenceService`. Removed `flutter_gemma` and all Gemma code. The app no longer
  downloads a ~2.6 GB model; the on-device model is managed by the system (AICore), and the release APK is about 20 MB.
- **New agent steps:** Triage and Branch (previously only in a notebook), Guide rewritten as a single-turn call with
  strict validation.
- **Hybrid UX:** cloud consent sheet (default off, revocable), route strip and per-answer route badge with fallback
  reason, limited mode for the no-model case.
- **Safety:** stricter out-of-corpus gate, Guide/Branch output checks, prompt-injection test suite.
- **Design:** answer screen with an emergency quick-call bar (999 / 112), tap-to-call verified contacts, numbered cited
  steps; font bundled so nothing is fetched at launch.
- **Android final round** (30 Nov): My people, Save as written, full verified cards on guided answers, Back through
  tabs, backup and device transfer turned off.
- **Web companion** (30 Nov): the same gate, Guide, consent, route badge and limited mode in desktop Chrome through the
  Firebase AI Logic JS SDK, with parity tests against the Dart code.
- **Kept from before:** the 41-card bilingual corpus and its source log, the retrieval approach, the app shell.

## Limitations (honest)

- **On-device inference was not demonstrated on a supported phone.** Every phone we could get (Galaxy A16, S22 Ultra,
  S24 Ultra) reports Gemini Nano `UNAVAILABLE`; none is on the ML Kit supported-device list. The on-device path is built
  and wired through the Firebase SDK, but untested on real Nano hardware.
- **On-device inference was shown in desktop Chrome only.** On a 16 GB Ubuntu laptop that was offline, Chrome's built-in
  model answered a short test prompt through Firebase AI Logic (`inferenceSource = on_device`). That shows nothing about
  Gemini Nano on a phone.
- **Web Guide answers on-device were tried only once per button, while online.** 5 of 6 Guide replies passed the validator. The five took 21.4–37.1 s (median 24.4 s). "Reach My People" was rejected because `[place]`, copied from the card, was read as a citation, so the verified cards were shown instead. Every run was `on_device` / `only_on_device` with cloud consent off, but **the laptop was online**. This isn't an offline test, a reliability rate or a check of medical accuracy.
- **A budget phone without Nano, during a total shutdown, gets no model at all.** We measured this on the Galaxy A16:
  offline requests fail in 50–95 ms. Niko Rada then switches to limited mode (verified cards and contacts, no AI).
- On-device output quality in Kiswahili and Sheng is unknown (Google validates English and Korean only).
- The firebase on-device SDK is experimental, foreground-only and subject to a per-app quota.
- Judge builds use the App Check **debug** provider. A public release would use Play Integrity instead.

## Future work

iOS through Firebase AI Logic (Apple Foundation Models), Play Integrity in place of the debug provider, native-speaker
review of the Sheng handling, and optional sync of Log reports to legal-aid partners.

## Repo layout

```
lib/agent/        Triage, Guide, Branch, AnswerFlow
lib/inference/    InferenceService, hybrid channel client, cloud consent
lib/services/     retrieval (rag.dart), local store
lib/ui/           panic grid, Ask, answer screen, Log, consent sheet, route status, Settings
android/app/src/main/kotlin/…/HybridInferencePlugin.kt   Firebase AI Logic hybrid inference
assets/corpus/    cards.jsonl (41 cards, EN/SW), SOURCES.md
web/              web companion (plain JS): inference.js, flow.js, rag.js, agent.js, consent.js, routing.js
test/             Dart tests (incl. gate/agent parity with web/); web tests: node --test 'web/test/*.test.mjs'
docs/             plan, research notes, test matrix, limited mode
```

## License

Apache License 2.0. See [`LICENSE`](LICENSE).
