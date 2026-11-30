# Final submission pack — #BuildHybridAI 2026 (prepared Mon 30 Nov 2026, 08:15 EAT)

Deadline: **Tue 1 Dec, 01:00 EAT** (Mon 30 Nov, 2:00pm PST). Feature freeze: **13:00 EAT today**. Rules checked
against https://firebasehybridaihackathon.devpost.com/rules (read 29 Nov).

Lines marked **[PROBE]** depend on the web on-device gate test (`web/probe.html`, Wi-Fi off). If it passes, keep them.
If it fails, delete them and use the "probe failed" variant given next to them.

Sections: A. decisions for you · B. Devpost text · C. what was built during the window · D. testing instructions ·
E. before the GitHub release · F. pre-submission checklist.

---

## A. Decisions for you (before pasting)

1. **Platform(s) on the Devpost form.** The rules say "Select at least one platform which represents your project …
   Submissions will be associated with the platform selected." Options:
   - **Android + Web (Chrome)** *(recommended if the probe passes)*: both are real, and the overview says multi-platform
     apps get strong consideration for the Grand Prize. Caveat: Web is build-from-source only (not hosted), and the
     rules "strongly encourage" a hosted URL.
   - **Android only**: simplest story; the web companion is then a bonus mentioned in the text.
2. **Video length budget**: keep it at 2:45 or under so nothing important falls past 3:00.

## B. Devpost text (paste-ready)

### Tagline
Verified crisis-safety guidance for Kenya that keeps answering when the network is cut, with on-device AI and
consent-gated cloud Gemini through Firebase AI Logic hybrid inference.

### Inspiration
On 25 June 2024, Kenya's "connectivity dropped nationwide by nearly 40% across at least 20 networks according to
measurements from IODA and Cloudflare" ([Access Now](https://www.accessnow.org/press-release/kenya-protests-internet-shutdown/)).
Enforced disappearances "increased by 450% from 10 cases in 2023 to 55 in 2024"
([Missing Voices Annual Report 2024](https://ke.boell.org/sites/default/files/2025-05/missing-voices-2024-annual-report-2024_compressed-3.pdf)).
For the August 2027 general elections, the Kofi Annan Foundation's Electoral Vulnerability Index gives Kenya a
"predicted probability of any electoral violence" of 84.1%
([EVI 2026–2027, Kenya](https://www.kofiannanfoundation.org/wp-content/uploads/2026/06/Kenya-Country-Analysis-Electoral-Vulnerability-Index-2026-2027.pdf)).
In 2007–08, the Waki Commission's report documented 1,133 deaths from post-election violence
([ICTJ summary](https://www.ictj.org/sites/default/files/ICTJ-Kenya-Truth-Accountability-2009-English.pdf)).

The moment someone needs clear guidance (tear gas, a friend bleeding, an arrest, a phone being searched) is the moment
a cloud-only app stops working. And crisis questions are among the most private things a person can type.

### What it does
- Ask in English, Kiswahili or Sheng, or tap a panic tile. Niko Rada answers with short numbered steps, each cited to
  one of 41 verified knowledge cards (ICRC, EFF, Kenya Red Cross, KHRC, LSK, IMLU, Amnesty Kenya, KNCHR, Missing Voices).
- Every answer shows which model served it (**on device** or **cloud**) and, on fallback, why.
- Off-topic questions are refused before any model sees them. With no model available, it still shows the verified
  cards and emergency contacts (limited mode), instantly.
- Emergency quick-call bar (999 / 112) and tap-to-call for the verified organisations on the cited card (Android).
- Describe an active incident and the Android app drafts a structured who/what/where/when report in the Log tab,
  stored only on the phone.
- **Web companion** (desktop Chrome): the same gate, cited answers, consent, route badge and limited mode.

### How we built it (Firebase AI Logic)
- **Android:** Flutter UI and a Dart agent loop (**Gate → Triage → Retrieve → Guide → Branch**). Firebase's hybrid
  on-device API on Android is native, so a Kotlin plugin wraps **`firebase-ai` + `firebase-ai-ondevice`**
  (`OnDeviceConfig`, `InferenceMode`), called over a MethodChannel from one Dart `InferenceService`, the only code
  that calls a model.
- **Web:** plain JavaScript with the **Firebase AI Logic JS SDK 13.4.0** (`getGenerativeModel` with a hybrid `mode`).
  On-device it uses Chrome's built-in model through the Prompt API; `web/inference.js` is the only code that calls a
  model.
- **The Firebase SDK does the routing.** The app only chooses the mode it is allowed to ask for: `PREFER_ON_DEVICE`
  when the user has agreed to cloud use, `ONLY_ON_DEVICE` when they haven't, `ONLY_IN_CLOUD` for Kiswahili/Sheng
  generation (on-device models are validated for English). The SDK's `inferenceSource` drives the route badge.
- Every model call is single-turn with a compact prompt (on-device limits: ~4,000-token request, ≤256-token reply).
- **Cloud consent** is off by default, explained in plain language, revocable, and read on every request.
- **App Check** protects Firebase AI Logic (debug provider for the judge build and localhost).
- **One agent, two codebases, kept identical:** the web gate, Guide prompt and validator are ports of the Dart code,
  pinned by shared fixtures generated from the Dart implementation and checked by both test suites (84 gate cases,
  exact prompts, 30 validator verdicts). 409 Dart tests and 146 web tests pass.

### Challenges
- **We could not get a phone with Gemini Nano.** A Galaxy A16, S22 Ultra and S24 Ultra all report the on-device model
  `UNAVAILABLE` (none is on the supported-device list). The Android on-device path is built and wired through the
  Firebase SDK, but we could not run it on Nano hardware.
- **[PROBE]** So we built the web companion: on a 16 GB Ubuntu laptop, Chrome's built-in model answered through
  Firebase AI Logic with Wi-Fi off, and the page showed `inferenceSource = on_device`.
  *(Probe failed variant: "We also built a web companion for desktop Chrome; on-device inference there was not
  demonstrated in time.")*
- **The "neither path" case is real.** On the A16, offline requests failed in 50–95 ms with a generic error. A
  pre-flight check now sends the user to limited mode instantly instead of a spinner. On the web, a hung on-device
  status check could block answers; it is now capped at 3 s.
- **Generated Kiswahili is risky.** Asked an ungrounded Sheng question, the cloud model answered in Kiswahili and called
  tear gas "machozi ya pilipili" ("pepper tears"). That is why Kiswahili users see the verified card text and every
  generated step must cite a card.

### What we built during the submission window
See section C (paste it as is).

### Accomplishments
- A crisis tool that never shows an ungrounded answer: refused, cited, or verified cards, nothing in between.
- Hybrid routing that respects consent and language, with the route visible on every answer.
- **[PROBE]** Real on-device inference through Firebase AI Logic, offline, in desktop Chrome.
- Honest about the no-model, no-network case, and still useful in it.

### What's next
A Nano-capable Android phone for on-device testing, iOS through Firebase AI Logic (Apple Foundation Models), Play
Integrity instead of the debug provider, hosting the web companion with reCAPTCHA Enterprise App Check, native-speaker
review of Sheng, and optional sync of reports to legal-aid partners.

### Built with
Flutter, Dart, Kotlin, Firebase AI Logic (Android `firebase-ai` + `firebase-ai-ondevice`; JS SDK 13.4.0), Firebase App
Check, Gemini, Chrome Prompt API, JavaScript.

## C. What was built during the submission window

Existing public repo; pre-window baseline commit **`c745a39`** (12 Aug 2026). Window work: 23–30 Nov 2026, 59 commits
(excluding merges), `git diff --stat c745a39..HEAD`: 110 files changed. The app has no public usage.

**Before the window:** a Flutter app that ran Gemma 4 E2B through `flutter_gemma` (a ~2.6 GB model download), with
Retrieve + Guide only; on-device generation had never been verified on a phone. The 41-card corpus and source log
existed.

**Built during the window:**
1. **New AI layer on Firebase AI Logic hybrid inference** (Android): Kotlin plugin over `firebase-ai` +
   `firebase-ai-ondevice`, MethodChannel, Dart `InferenceService`; App Check. All Gemma code removed; release APK 19 MB.
2. **Agent loop:** Triage and Branch (previously only in a notebook); Guide rebuilt as a single-turn call with strict
   output validation.
3. **Hybrid UX:** cloud consent (default off, revocable), route strip and per-answer route badge with fallback reason,
   limited mode with a pre-flight route check.
4. **Safety:** stricter out-of-corpus gate, Guide/Branch output checks (citations, links, phone numbers, prompt echo,
   grounding), 37-case prompt-injection suite.
5. **Design:** answer screen with emergency quick-call bar, tap-to-call verified contacts, numbered cited steps; font
   bundled (no network at launch).
6. **Web companion** (30 Nov): plain-JS app on the Firebase AI Logic JS SDK with the same gate, Guide, consent, route
   badge and limited mode; on-device model download button; parity fixtures shared with the Dart tests.
7. **Docs:** sourced statistics, research notes, test matrix, build-from-source steps.

**Kept from before:** the corpus and its source log, the retrieval approach, the app shell.

## D. Testing instructions for judges (paste into the Devpost testing field)

**Android (primary)**
1. Download `niko-rada-judge.apk` from the GitHub release: `<RELEASE URL — fill in after section E>` and install it on
   an Android 8.0+ phone (allow installs from your browser).
2. Phones with Gemini Nano (the hackathon FAQ lists e.g. Pixel 10 and 11, Galaxy S26+) can answer on-device. On other phones, tap the
   route status strip at the top (or the banner on a limited answer), read the consent sheet and allow cloud AI.
3. Try a panic tile (e.g. Tear Gas), "police wameshika rafiki yangu", and "what's the weather" (refused).
4. Airplane mode on a phone without Nano shows limited mode: verified cards and contacts, no AI.
No account, key or setup needed. The build keeps working until at least 16 Dec 2026.

**Web companion (build from source, desktop Chrome)**
Steps in `web/README.md`: create a Firebase project with AI Logic (Gemini Developer API), register a web app and copy
its config into `web/firebase-config.js`, register an App Check debug token (cloud route only), then
`cd web && python3 -m http.server 8080` and open `http://localhost:8080`. Without any setup the page still opens and
shows the gate and verified cards. On-device needs Chrome's built-in model (hardware requirements in the README).
The demo video shows the on-device route.

## E. Before you publish the GitHub release (exact order)

1. **Freeze**: stop feature work at 13:00 EAT.
2. **Merge** `feat/web-companion` into `main` (item 4; I do it after tests pass and the scan is read).
3. **Signed judge APK** (`docs/RELEASE_PREP.md`, checklist steps 3–5): `local.properties` lines with your keystore path
   and alias `niko-rada-release`, build with the password from the hidden prompt, then the `apksigner` check (signer
   is your keystore, not "Android Debug"; app is debuggable).
4. **API key**: if the Android Firebase API key is restricted to Android apps, add the new keystore's SHA-1
   (`docs/RELEASE_PREP.md` section C).
5. **A16 test from a clean install**: uninstall, install the signed APK, run `docs/TEST_MATRIX.md` rows 1–12, at least
   1 (airplane, limited), 3 (online, no consent) and the consent → cloud answer.
6. **Console checks** (`docs/RELEASE_PREP.md` section D): billing disabled (Spark), per-user rate limit lowered, quota
   alert or a daily look at the metrics; App Check debug token and API stay live until 16 Dec.
7. **Rename** the APK to `niko-rada-judge.apk`; note its SHA-256 (`sha256sum`).
8. **Tag** the commit you submit: `git tag v1.0.0-buildhybridai <sha>` (I can do this; push the tag after the scan).
9. **Tell me "publish"**: I create the GitHub release on that tag with the notes from `docs/RELEASE_PREP.md` section E
   (including the debug-token warning) and attach the APK. Then test the download link from a phone.
10. Paste the release URL into section D.

## F. Pre-submission checklist (against the official rules)

**Repository**
- [ ] Public on GitHub; **Apache-2.0** detected and shown in the About section (check the repo page sidebar).
- [ ] README states the value proposition, setup and run steps (Android and web), and where Firebase AI Logic is called.
- [ ] Firebase AI Logic is **imported and called at runtime**: `HybridInferencePlugin.kt` (Android), `web/inference.js`
      (web). Linked from the README.
- [ ] No production API keys, live project secrets or PII in the repo, the Devpost form or the testing instructions
      (scan `main` after the merge; `web/firebase-config.js` and `android/app/google-services.json` untracked).
- [ ] Release tag on the submitted commit; commits after the deadline are not evaluated.

**Devpost form**
- [ ] Platform(s) selected (section A1); they match what the video shows.
- [ ] Text covers: how Firebase AI Logic is used, features, value proposition (section B).
- [ ] "What was built during the window" summary (section C), since the app existed before the window.
- [ ] Repo URL.
- [ ] Video: public on YouTube, English, **≤ 3:00**, shows the project working on the selected platform(s).
- [ ] Testing instructions with the APK link (section D); no keys or tokens in them.
- [ ] Optional but encouraged: installable build link (the APK release). No hosted URL (hosting cut).

**Video content rules**
- [ ] No third-party advertising, slogans, logos or trademarks implying endorsement (no partner/organisation logos;
      naming card sources in text is fine).
- [ ] No App Check token, config values, API keys, console screens with IDs, logcat, personal data or real phone numbers
      on screen (the corpus's public emergency numbers are fine).
- [ ] Only cited statistics, each with its source on screen.

**Eligibility and support**
- [ ] No financial or preferential support from Google or Devpost (owner confirmed; Decision log, 29 Nov).
- [ ] Judging period 10–16 Dec: APK, Firebase project, API and App Check debug token stay valid until at least 16 Dec.

**Timing**
- [ ] Submit by Mon 30 Nov 19:00 EAT (6 hours of buffer before 01:00 EAT).
