# README plan (for the #BuildHybridAI submission)

The current `README.md` still describes the earlier Gemma sprint build. It gets rewritten in Phase 5 to this outline.
Judges may judge from the README, Devpost text and video alone, so everything that matters must be readable there.

## Outline
1. **What it is** (2–3 lines): Niko Rada, a crisis-safety guide for Kenya; grounded, cited answers; works with no signal.
2. **Why** (value proposition) with the verified statistics, each linked to its source (table below).
3. **How Firebase AI Logic hybrid inference is used**
   - Architecture diagram: Flutter UI → Dart `AnswerFlow` (gate → Retrieve → Guide) → `InferenceService` →
     MethodChannel → Kotlin `HybridInferencePlugin` → Firebase AI Logic (`PREFER_ON_DEVICE` / `ONLY_ON_DEVICE` /
     `ONLY_IN_CLOUD`) → Gemini Nano on-device or Gemini in the cloud.
   - Call sites, as links: `android/app/src/main/kotlin/com/nikorada/niko_rada/HybridInferencePlugin.kt`
     (the only place a model is called), `lib/inference/hybrid_inference_service.dart` (consent → mode),
     `lib/agent/answer_flow.dart`.
   - Routing table: on-device by default; cloud only with consent; offline → on-device only; neither → limited mode.
4. **Safety design**: out-of-corpus gate before any model; citations required; phone numbers only from verified cards;
   output validation; cloud consent off by default and revocable.
5. **Screenshots**: route badge (on-device / cloud + fallback reason), consent sheet, limited mode.
6. **Install the APK** (GitHub release link) and **build from source** (setup steps below).
7. **Built during the window**: summary of the diff against `c745a39`, honest.
8. **Limitations**: on-device validated for English only; a budget phone without Nano during a total shutdown gets no
   model (limited mode instead); state whether on-device was filmed on a supported phone.
9. **Future work**: iOS (Apple Foundation Models through Firebase AI Logic; out of scope for this build), Play Integrity
   instead of the App Check debug provider, native Sheng review, incident sync to legal-aid partners.
10. **License**: Apache-2.0.

## Sources table (statistics verified by the owner, 26 Nov 2026; links found and checked by Claude Code, 29 Nov 2026)
Do not add a statistic without a source link. The owner checks each link before submission.

| Statistic | Used in | Source (link) | What the source says (checked 29 Nov) |
|---|---|---|---|
| ~40% connectivity drop across 20+ networks, 25 June 2024 | Why | [Access Now, press release, 25 Jun 2024](https://www.accessnow.org/press-release/kenya-protests-internet-shutdown/) | "connectivity dropped nationwide by nearly 40% across at least 20 networks according to measurements from IODA and Cloudflare" (from about 4:00 pm local time). |
| 450% rise in enforced disappearances, 2023→2024 | Why | [Missing Voices Annual Report 2024 (PDF), Table 1, PDF p. 5](https://ke.boell.org/sites/default/files/2025-05/missing-voices-2024-annual-report-2024_compressed-3.pdf); release: [Heinrich-Böll-Stiftung, 7 May 2025](https://ke.boell.org/en/node/1281) | Table 1: enforced disappearances 10 (2023) → 55 (2024), "450%". Release: "increased by 450% from 10 cases in 2023 to 55 in 2024." |
| Electoral Vulnerability Index: above 80% (84.1% and 81.6%) | Why | Kofi Annan Foundation, both released June 2026: [Kenya Country Analysis (PDF)](https://www.kofiannanfoundation.org/wp-content/uploads/2026/06/Kenya-Country-Analysis-Electoral-Vulnerability-Index-2026-2027.pdf); [all-countries table (PDF)](https://www.kofiannanfoundation.org/wp-content/uploads/2026/06/2026-2027-Electoral-Vulnerability-Index_all-countries.pdf); index page: [EVI](https://www.kofiannanfoundation.org/elections-democracy/electoral-vulnerability-index/) | Kenya analysis: "EVI RISK INDEX: 45.4 \| PREDICTED PROBABILITY OF ANY ELECTORAL VIOLENCE: 84.1%", under "GENERAL ELECTIONS: AUGUST 2027". All-countries table, Kenya: risk index 43.9, "Predicted likelihood of violence" 81.6 (checked 30 Nov). The two documents disagree; neither PDF explains why. |
| 1,133 deaths in the 2007–08 post-election violence | Why | [ICTJ, "Truth and Accountability for Kenya" (2009, PDF)](https://www.ictj.org/sites/default/files/ICTJ-Kenya-Truth-Accountability-2009-English.pdf), summarising the Waki Commission (CIPEV) report; full report: [Kenya Parliament library record](https://libraryir.parliament.go.ke/items/f5cddc2c-be79-4c23-9174-d322177cc13e/full) | ICTJ: "The Commission's report, released October 15, 2008, documents 3,561 injuries, 117,216 instances of property destruction and 1,133 deaths". The full report (310 MB PDF) was **not opened**. |
| June 2025 order to stop live broadcasting of protests | DESIGN, WRITEUP | [The Star, 25 Jun 2025](https://www.the-star.co.ke/news/2025-06-25-ca-orders-stop-to-live-coverage-of-protests) (CA directive signed by DG David Mugonyi); [Citizen Digital, 27 Nov 2025](https://citizen.digital/article/high-court-dismisses-communications-authority-directive-banning-live-broadcast-of-protests-n373697) | "All television and radio stations are directed to stop any live coverage of the demonstrations forthwith." Court: "The High Court has quashed a directive issued by the Communications Authority of Kenya (CA)". The regulator's own site (ca.go.ke) could not be opened (expired TLS certificate); quotes are from the press. |
| May 2025 High Court order on shutdowns | DESIGN, WRITEUP | [Kenyans.co.ke, 14 May 2025](https://www.kenyans.co.ke/news/112042-court-orders-communications-authority-kenya-not-shut-down-internet); [Citizen Digital, 14 May 2025](https://www.citizen.digital/news/court-blocks-government-mobile-operators-from-shutting-down-internet-n362744); petition: [HCCHRPET/276/2025, ICJ Kenya & others v CA & others (PDF)](https://blog.bake.co.ke/wp-content/uploads/2025/05/HCCHRPET.276.2025-ICJ-v-CA-Internet-Shutdown-Case.pdf) | "Pending the full hearing and determination of the petition filed on May 13, the court hereby issues a conservatory order restraining the respondents, jointly and severally, from unlawfully causing, directing, enforcing, or implementing any wholesale shutdown, blockage, or denial of access to the internet". **Interim, not final**; no ruling on the merits found. The old wording "now bars shutdowns" overstated it and was replaced. |
| Surveillance used to trace people | DESIGN, WRITEUP | [HapaKenya, 11 Mar 2026](https://hapakenya.com/2026/03/11/lsk-sues-safaricom-police-over-systemic-data-breaches-state-sponsored-surveillance/) (LSK petition); [The Eastleigh Voice, 7 Nov 2024](https://eastleighvoice.co.ke/national/88078/how-police-used-cctv-footage-to-arrest-people-involved-in-june-protests) | LSK petition (an allegation): "Police used “triangulation data” to pinpoint his location"; Safaricom "disclosed Mokaya’s identifying information and call records to the DCI based solely on a request letter, not a court order"; respondents include "Kenya Power (alleged to have facilitated home location tracking)". Police: "The National Police Service has confirmed that it used CCTV images to track down persons involved in the June protests". **Electricity-token data: no source found → removed.** |
| 2013 election calm and early-warning systems (Uwiano) | DESIGN, WRITEUP | [Feinstein International Center (Tufts) for USAID/OFDA, July 2013 (PDF)](https://fic.tufts.edu/wp-content/uploads/TUFTS_1385_Kenya_4_online-UPDATED.pdf); [UNDP Kenya, Annual Report 2013 (PDF)](https://www.undp.org/sites/g/files/zskgke326/files/migration/ke/UNDP-ANNUAL-REPORT-2013.pdf) | Tufts: "…and perhaps most importantly the preparation and preparedness of the security forces—all played a role"; "it is probable that the influence of the policing was more important in ensuring the lack of election-related violence." UNDP: "…came together to establish a Platform for Peace dubbed UWIANO"; "The Amani 108 sms platform was instrumental in liking [sic] security officers and peace mediators to conflict zones during the elections." The old wording "largely / in real part because of" early-warning systems overstated it and was replaced; "SMS trees" was dropped (not in these sources). |
| Telegram blocked on some networks, November 2023 and November 2024 | Reference only (not quoted in the README or Devpost text) | [OONI, 14 May 2025](https://ooni.org/post/2025-kenya-blocked-telegram-kcse-exams/) | During the KCSE exams. 2023: "intermittently blocked on Safaricom (AS33771 and AS37061) and Airtel (AS36926), and persistently blocked on Jambonet (AS12455)". 2024: "blocked on Safaricom (AS33771 and AS37061), Jambonet (AS12455), and on Jamil Telecommunications (AS36866)" (checked 30 Nov). |
| Corpus card sources (ICRC, EFF, KRCS, KHRC, LSK, IMLU, …) | Safety design | `assets/corpus/SOURCES.md` | |

### Where a source differs from our wording
Status 29 Nov (owner's instruction): README, DESIGN.md, WRITEUP.md and the Devpost draft now quote each source's own
wording with attribution. Items 2–4 were removed from DESIGN.md and WRITEUP.md (replaced by sourced text).
30 Nov: the four claims that were marked "not checked" now have sources (table above) and were reworded to match them;
electricity-token data and "SMS trees" were removed (no source). None of the four ever appeared in README.md,
docs/SUBMISSION_DRAFT.md or the video script. No number was changed;
"~40%", "~84%" became the sources' "nearly 40%" and "84.1%".
1. **40%: other measurements give different numbers.** NetBlocks (as reported by
   [Hypertext, 28 Jun 2024](https://htxt.co.za/2024/06/kenya-quietly-saw-an-internet-shutdown-during-violent-protests/)):
   availability "dropped from around 100 down to just over 40 percent", i.e. a drop of ~60%, a different measure.
   [IODA's own report](https://ioda.inetintel.cc.gatech.edu/reports/the-kenya-june-25-2024-internet-disruption-subsea-cable-cut-or-shutdown/)
   gives 50% of responsive addresses lost at the lowest point (active probing) and ~7 hours; it finds "3 signatures of a
   government-directed shutdown, 2 signatures of a spontaneous outage". The ~40% figure is Access Now's summary of
   IODA and Cloudflare, not a number in IODA's report.
2. **"NetBlocks found no physical damage" (DESIGN.md, WRITEUP.md): not found in any source read.** NetBlocks was quoted
   ([TechCrunch, 25 Jun 2024](https://techcrunch.com/2024/06/25/internet-goes-dark-in-kenya-in-the-wake-of-major-protests-over-finance-bill))
   as saying the outage had "much higher impact to Kenya than past confirmed major subsea cable cuts". That is not a
   finding of "no physical damage". The new README and Devpost draft do not use the phrase.
3. **Age 18–34 for disappeared people (DESIGN.md, WRITEUP.md).** The Missing Voices report gives **19–34** for enforced
   disappearances (18 of the 55 victims; 27 not classified by age) and **18–34** for extrajudicial killings.
   Male/female: 45 / 9 (1 not indicated). Not used in the new README.
4. **"Targeted for online posts / activity" (DESIGN.md, WRITEUP.md): not in the Missing Voices report.** It mentions
   TikTok and X only as sources of evidence. Not used in the new README.
5. **Above 80%: what it measures.** "Predicted probability of any electoral violence", for the 2026–2027 cycle (elections
   August 2027). The Foundation says the EVI "does not predict that violence will occur". The
   Foundation's two June 2026 documents disagree: the Kenya analysis gives 84.1% (risk index 45.4) and the all-countries
   table gives 81.6% (risk index 43.9). Say "above 80%", then give and link both figures. The Star (15 Jul 2026) uses
   43.9 and 81.6%, and "second-riskiest democracy", which we don't use.
6. **1,133**: checked only in the ICTJ summary, not in the Waki report itself.

## Setup for judges (build from source)
The repo contains **no Firebase config**. `android/app/google-services.json` is gitignored; judges create their own
Firebase project. Steps to put in the README:

1. Install Flutter (stable) and the Android SDK (platform 36). A physical Android phone; for on-device inference, one
   from the ML Kit GenAI supported-device list (https://developers.google.com/ml-kit/genai). Other phones use the cloud
   route.
2. Create a Firebase project → **AI Logic** → get started with the **Gemini Developer API**.
3. Add an Android app with package name `com.nikorada.niko_rada`. Download `google-services.json` into `android/app/`.
   `android/app/google-services.json.example` shows the expected shape; never commit the real file.
4. **App Check** (required by Firebase AI Logic): register the app with App Check, then open
   App Check → Apps → ⋮ → **Manage debug tokens** and create a debug token.
5. Put the token in `android/local.properties` (gitignored) as `nikoRada.appCheckDebugToken=<your token>`, or export
   `NIKO_RADA_APP_CHECK_DEBUG_TOKEN`. Without it, run the app once and copy the token the SDK prints to logcat
   (`DebugAppCheckProvider`), then register that one in the console.
6. `flutter pub get && flutter build apk --debug --target-platform android-arm64`, install, open the app.
7. Without step 2–5 the app still runs: it reports "AI not set up" and works in limited mode (verified cards and
   contacts).

## Rules this README must respect
- No production API keys, live secrets, tokens or PII in the README, the Devpost form or the testing instructions.
- The APK we publish keeps working until at least 16 Dec 2026 (judging period 10–16 Dec).
