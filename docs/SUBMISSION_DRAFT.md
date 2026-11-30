# Devpost submission draft + demo video script (29 Nov 2026)

> **Superseded on 30 Nov by [`SUBMISSION_PACK.md`](SUBMISSION_PACK.md)** (Devpost text with the web companion, window summary, testing instructions, checklist). This file is kept for history; its video script is replaced by the video plan in the pack.

Owner: paste the Devpost sections into the form; edit freely. Anything in [brackets] needs your input.
Platform to select on Devpost: **Android**.

---

## Devpost: tagline
A crisis-safety guide for Kenya that answers on the phone when the network is cut, with Gemini Nano on-device and
Gemini in the cloud through Firebase AI Logic hybrid inference.

## Devpost: Inspiration
On 25 June 2024, Kenya's "connectivity dropped nationwide by nearly 40% across at least 20 networks according to
measurements from IODA and Cloudflare" ([Access Now](https://www.accessnow.org/press-release/kenya-protests-internet-shutdown/)). Enforced disappearances "increased by 450% from 10 cases in
2023 to 55 in 2024" ([Missing Voices Annual Report 2024](https://ke.boell.org/sites/default/files/2025-05/missing-voices-2024-annual-report-2024_compressed-3.pdf)). For the August 2027 general elections, the Kofi Annan
Foundation's Electoral Vulnerability Index puts Kenya's predicted probability of electoral violence above 80%: 84.1% in
its [Kenya country analysis](https://www.kofiannanfoundation.org/wp-content/uploads/2026/06/Kenya-Country-Analysis-Electoral-Vulnerability-Index-2026-2027.pdf)
and 81.6% in its [all-countries table](https://www.kofiannanfoundation.org/wp-content/uploads/2026/06/2026-2027-Electoral-Vulnerability-Index_all-countries.pdf) (both June 2026). In 2007–08, the Waki Commission's report documented 1,133 deaths from post-election
violence ([ICTJ summary](https://www.ictj.org/sites/default/files/ICTJ-Kenya-Truth-Accountability-2009-English.pdf)).

The moment someone needs clear guidance (tear gas, a friend bleeding, an arrest, a phone being searched) is the moment
a cloud-only app stops working. And crisis questions are among the most private things a person can type.

## Devpost: What it does
- Ask in English, Kiswahili or Sheng, or tap a panic tile. Niko Rada answers with short numbered steps, each cited to
  one of 41 verified knowledge cards (ICRC, EFF, Kenya Red Cross, KHRC, LSK, IMLU, Amnesty Kenya, KNCHR, Missing Voices).
- Every answer shows which model served it (**on-device** or **cloud**) and, on fallback, why.
- Emergency quick-call bar (999 / 112) on every answer; tap-to-call for the verified organisations on the cited card.
- If you describe an active incident, it drafts a structured who/what/where/when report in the Log tab, stored only on
  the phone.
- Off-topic questions are refused before any model sees them. With no model available at all, it still shows the
  verified cards and contacts (limited mode).

## Devpost: How we built it (Firebase AI Logic)
- Flutter UI and a Dart agent loop: **Gate → Triage → Retrieve → Guide → Branch**. Each model step is a single-turn
  call with a compact prompt, sized for Gemini Nano's limits (~4,000-token request, ≤256-token reply). Retrieve is
  pure Dart.
- Firebase's hybrid on-device API on Android is native, so a Kotlin plugin wraps **`firebase-ai` +
  `firebase-ai-ondevice`** (`OnDeviceConfig`, `InferenceMode`) and is called over a MethodChannel from one Dart
  `InferenceService`. It is the only code in the app that calls a model.
- **The Firebase SDK does the routing.** The app only chooses the mode it is allowed to ask for: `PREFER_ON_DEVICE` when
  the user has agreed to cloud use, `ONLY_ON_DEVICE` when they haven't, `ONLY_IN_CLOUD` for Kiswahili/Sheng generation
  (Nano is validated for English only). The SDK's `inferenceSource` drives the route badge.
- **Cloud consent** is off by default, explained in plain language, and revocable in Settings; it is read on every request.
- **App Check** protects the Firebase AI Logic calls (debug provider for the judge build).
- 287 automated tests: routing (supported / unsupported / offline / cloud error / consent denied), the out-of-corpus
  gate in three languages, and a 37-case prompt-injection suite.

## Devpost: Challenges
- **We could not get a phone with Gemini Nano.** A Galaxy A16, S22 Ultra and S24 Ultra all report the on-device model
  `UNAVAILABLE` (none is on the ML Kit supported-device list). [Update if the Pixel 9 / another phone worked.]
  We built and tested the on-device path through the SDK but could not film it on real Nano hardware.
- **The "neither path" case is real.** On the A16, offline requests failed in 50–95 ms with a generic error. We map it
  to a typed error and a pre-flight check, so the user sees limited mode instantly instead of a spinner.
- **Generated Kiswahili is risky.** Asked an ungrounded Sheng question, the cloud model answered in Kiswahili and called
  tear gas "machozi ya pilipili" ("pepper tears"). That is why the app shows verified Kiswahili card text and every
  generated step must cite a card.
- `download()` reported "completed" while the status stayed `UNAVAILABLE`; we trust `checkStatus()` only.

## Devpost: What we built during the submission window
Existing repo; baseline commit `c745a39` (before 23 Nov). 53 commits, 23–29 Nov. The old app ran Gemma through
`flutter_gemma`, had only Retrieve + Guide, and on-device generation had never been verified on a phone. During the
window we replaced the whole AI layer with Firebase AI Logic hybrid inference (Kotlin plugin, MethodChannel, Dart
`InferenceService`), removed all Gemma code (no more 2.6 GB model download; 19 MB release APK), added Triage and Branch,
rebuilt Guide as a validated single-turn call, added cloud consent, the route badge and limited mode, tightened the
safety gate and output checks, added the prompt-injection suite, and redesigned the answer screen. Kept from before:
the 41-card corpus and its source log, the retrieval approach and the app shell. The app has no public usage.

## Devpost: Accomplishments
- A crisis app that never shows an ungrounded answer: refused, cited, or limited mode, nothing in between.
- Hybrid routing that respects consent and language, with the route visible on every answer.
- Honest about the no-Nano, no-network case, and still useful in it.

## Devpost: What's next
iOS through Firebase AI Logic (Apple Foundation Models), Play Integrity instead of the debug provider, native-speaker
review of Sheng, testing on a Nano phone, optional sync of reports to legal-aid partners.

## Devpost: Testing instructions for judges
1. Install the APK from the GitHub release [link] on an Android 8.0+ phone.
2. Phones on the ML Kit GenAI device list (e.g. Pixel 9 and later) can answer on-device; on others, open the route
   strip at the top, read the consent sheet and allow cloud use to see the cloud route.
3. Try: "tear gas, my eyes are burning", "police wameshika rafiki yangu", "what's the weather" (refused).
4. Turn on airplane mode on a phone without Nano to see limited mode.
The APK keeps working until at least 16 Dec 2026. No keys or accounts needed.

---

Earlier draft. The final video may differ.

## Demo video script (≤ 3:00, English, filmed on the real phone)

Assumes no Nano phone was filmed. If one was, replace 0:20–1:05 with the airplane-mode on-device answer.

| Time | Screen | Voice-over |
|---|---|---|
| 0:00–0:20 | Title card, then the app's panic grid | "On 25 June 2024, Kenya's connectivity dropped nationwide by nearly 40%, across at least 20 networks. The people who need help most lose it first. Niko Rada is a safety guide built to keep working when that happens." On screen: "Access Now, 25 June 2024, citing IODA and Cloudflare measurements". |
| 0:20–0:40 | Architecture slide (README diagram) | "Every answer goes through Firebase AI Logic hybrid inference: Gemini Nano on the phone when it's supported, Gemini in the cloud when it isn't, and only with your consent. The Firebase SDK does the routing." |
| 0:40–1:05 | Galaxy A16, online, consent off: ask "tear gas, my eyes are burning" | "This phone has no Gemini Nano. Consent is off, so nothing leaves the phone: it shows the verified cards and emergency contacts." Point at the limited-mode banner and its reason. |
| 1:05–1:35 | Open the consent sheet, read one line, allow. Ask again | "I choose to allow the cloud. Now Gemini answers: short steps, each cited to a verified card. The badge says Cloud, and why: no on-device model on this phone." Tap a citation. |
| 1:35–1:55 | Ask in Kiswahili/Sheng ("police wameshika rafiki yangu") | "Kiswahili goes to the cloud, because Nano is validated for English only. Phone numbers are never generated: these come straight from the verified card." Tap-to-call opens the dialer. |
| 1:55–2:15 | Ask "what's the weather"; then an active incident in the Log tab | "Off-topic questions are refused before any model sees them. Describe an incident and it drafts a structured report, kept on the phone." |
| 2:15–2:35 | Airplane mode on; ask again | "Total shutdown, budget phone, no Nano: no model can answer. That's our honest limitation. Niko Rada still gives the verified steps and contacts instantly." |
| 2:35–2:55 | Settings: revoke consent; README / repo slide | "Consent is revocable at any time. On a Nano phone, the same flow runs fully on-device, offline. Open source, Apache 2.0." |
| 2:55–3:00 | End card: Niko Rada, repo URL | — |

Filming notes: screen-record on the phone (no secrets on screen: no logcat, no Firebase console, no token); synthetic
questions only; turn off notifications; record voice-over separately if the room is noisy.
