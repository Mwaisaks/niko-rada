# Final submission pack — #BuildHybridAI 2026 (final pass Mon 30 Nov 2026, evening EAT)

Deadline: **Tue 1 Dec, 01:00 EAT** (Mon 30 Nov, 2:00pm PST). Submit by **23:00 EAT**. Rules checked
against https://firebasehybridaihackathon.devpost.com/rules (read 29 Nov).

**Web on-device probe: passed (owner, 30 Nov).** In `web/probe.html` with the laptop offline, desktop Chrome replied
`tear_gas|medium|yes` with `inferenceSource=on_device`, `mode=only_on_device`. That is one short classification, not a
full Guide answer. The screenshot's network line said
"online" because of a bug, now fixed (`navigator.onLine` stays true on Linux while Docker's `docker0` is up), so don't
use that screenshot as proof of being offline.

**Web Guide evaluation (owner, 30 Nov, current prompt).** In one run per English panic button, 5 of 6 Guide replies passed the validator. The five took 21.4–37.1 s (median 24.4 s). "Reach My People" was rejected because `[place]`, copied from the card, was read as a citation, so the verified cards were shown instead. Every run was `on_device` / `only_on_device` with cloud consent off, but **the laptop was online**. This isn't an offline test, a reliability rate or a check of medical accuracy. Film Tear Gas, not
Reach My People.

Sections: A. decisions for you · B. Devpost text · C. what was built during the window · D. testing instructions ·
E. before the GitHub release · F. pre-submission checklist.

---

## A. Decisions for you (before pasting)

1. **Platform(s) on the Devpost form: decided, Android + Web.** The video must show both. The rules say "Select at least one platform which represents your project …
   Submissions will be associated with the platform selected." The overview says multi-platform apps get strong
   consideration for the Grand Prize. Caveat: Web is build-from-source only (not hosted), and the rules "strongly
   encourage" a hosted URL.
2. **Video length budget**: keep it at 2:45 or under so nothing important falls past 3:00 (`docs/VIDEO_PLAN.md`).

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
- Keep up to 3 trusted contacts on the phone (**My people**): Call opens the dialer, and Text opens the SMS app with an
  editable draft. Nothing is called or sent automatically, and contacts never reach a model (Android).
- Open the full verified card behind each cited answer (Android).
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
  exact prompts, 30 validator verdicts). 433 Dart tests and 151 web tests pass.

### Challenges
- **We could not get a phone with Gemini Nano.** A Galaxy A16, S22 Ultra and S24 Ultra all report the on-device model
  `UNAVAILABLE` (none is on the supported-device list). The Android on-device path is built and wired through the
  Firebase SDK, but we could not run it on Nano hardware.
- **So we built the web companion.** On a 16 GB Ubuntu laptop that was offline, Chrome's built-in model answered our
  test prompt (a short tear-gas triage) through Firebase AI Logic, and the SDK reported `inferenceSource = on_device`.
  We showed on-device inference on desktop Chrome, not on a phone. In a separate check with the laptop online and
  cloud AI off, 5 of 6 on-device Guide replies passed our checks (one run per button, 21–37 s each). The sixth was
  rejected, so the verified cards were shown instead. That is too few runs to be a reliability rate.
- **"Online" can be wrong.** On Linux, `navigator.onLine` stays true while a Docker network is up, even with Wi-Fi off.
  The web companion now confirms its connection with a small request and checks again on every question.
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
- Real on-device inference through Firebase AI Logic, offline, in desktop Chrome (not yet on a phone).
- Honest about the no-model, no-network case, and still useful in it.

### What's next
A Nano-capable Android phone for on-device testing, iOS through Firebase AI Logic (Apple Foundation Models), Play
Integrity instead of the debug provider, hosting the web companion with reCAPTCHA Enterprise App Check, native-speaker
review of Sheng, and optional sync of reports to legal-aid partners.

### Built with
Flutter, Dart, Kotlin, Firebase AI Logic (Android `firebase-ai` + `firebase-ai-ondevice`; JS SDK 13.4.0), Firebase App
Check, Gemini, Chrome Prompt API, JavaScript.

## C. What was built during the submission window

Existing public repo; pre-window baseline commit **`c745a39`** (12 Aug 2026). Window work: 23–30 Nov 2026, 67 commits
(excluding merges), `git diff --stat c745a39..HEAD`: 124 files changed. The app has no public usage.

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
7. **Android final round** (30 Nov): My people; Log accounts the AI didn't use can be saved as written, and edits are
   kept; full verified cards on guided answers; Back through tabs; Android backup and device transfer turned off.
8. **Docs:** sourced statistics, research notes, test matrix, build-from-source steps.

**Kept from before:** the corpus and its source log, the retrieval approach, the app shell.

## D. Testing instructions for judges (paste into the Devpost testing field)

**Android (primary)**
1. Download `niko-rada-judge.apk` from the GitHub release: `<RELEASE URL — fill in after section E>` and install it on
   an Android 8.0+ phone (allow installs from your browser).
2. Phones with Gemini Nano (the hackathon FAQ lists e.g. Pixel 10 and 11, Galaxy S26+) should be able to answer
   on-device; we had no such phone, so that path is untested. On other phones, tap the
   route status strip at the top (or the banner on a limited answer), read the consent sheet and allow cloud AI.
3. Try a panic tile (e.g. Tear Gas), "police wameshika rafiki yangu", and "what's the weather" (refused).
4. Airplane mode on a phone without Nano shows limited mode: verified cards and contacts, no AI.
No account, key or setup needed. The build keeps working until at least 16 Dec 2026.

**Web companion (build from source, desktop Chrome)**
Steps in `web/README.md`: create a Firebase project with AI Logic (Gemini Developer API), register a web app and copy
its config into `web/firebase-config.js`, register an App Check debug token (cloud route only), then
`cd web && python3 -m http.server 8080` and open `http://localhost:8080`. Without any setup the page still opens and
shows the gate and verified cards. On-device needs Chrome's built-in model (hardware requirements in the README).
The demo video shows the on-device route in desktop Chrome, not on a phone.

## E. Before you publish the GitHub release

Ready:
- [ ] **REBUILD NEEDED.** The app code changed after the 07:56 APK was built. That APK (SHA-256 `a1138094…d274`) and
      its copy `build/release/niko-rada-judge.apk` are **out of date: don't publish them**. The earlier claim that the
      app source hadn't changed since `9845a74` no longer holds.
- [ ] After the owner rebuilds: check the signer again (the old APK had `CN=Niko Rada`, SHA-1
      `aba6a3639158e990c356437aa8f12b375a25ae14`), check it's debuggable, note the size, replace
      `build/release/niko-rada-judge.apk`, and put the new SHA-256 here and in `docs/RELEASE_NOTES.md`.
- [x] Release notes with the debug-token warning: `docs/RELEASE_NOTES.md`.

Owner, before saying "publish":
- [ ] The A16 passes from a clean install, including at least matrix rows 1 (airplane), 3 (no consent), 4 (consent →
      cloud), 9 (refusal) and 16–20 (new features). It's not confirmed whether the API key is restricted. If row 4
      gives a 403, check that first and, if it is, add the new SHA-1 to the API key (`docs/RELEASE_PREP.md` section C).
- [ ] Console checks (`docs/RELEASE_PREP.md` section D): billing disabled, lower per-user rate limit. The release notes
      don't claim either one.

Then:
1. Finish all changes and push `main`. Create the tag `v1.0.0-buildhybridai` on that commit.
2. On "publish": check the SHA-256, push the tag, create the release with `docs/RELEASE_NOTES.md` and attach the APK.
3. Download the APK from the release on a phone, check it installs, and paste the release URL into section D.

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
- [ ] **Android and Web** both selected (section A1); they match what the video shows.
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
- [ ] Submit by Mon 30 Nov 23:00 EAT (2 hours of buffer before 01:00 EAT).
