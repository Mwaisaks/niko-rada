# Niko Rada: an offline safety companion for when the network goes dark

> **Historical document.** This describes the earlier Gemma-based build (`flutter_gemma`, Gemma 4 E2B on-device),
> made for the Build with Gemma sprint before the #BuildHybridAI window (baseline commit `c745a39`). It is kept for
> history. The current app runs on Firebase AI Logic hybrid inference: see [`README.md`](README.md).

*Build with Gemma — GDG on Campus UoN · Track: Civic Engagement & Accessibility*

**Niko Rada** — "stay alert," a common Kiswahili-Sheng phrase, used here descriptively.

---

## The problem

When Kenyans protest, two things happen with grim reliability — both documented in the last 24 months, not speculation.

**The network goes dark.** On 25 June 2024, "connectivity dropped nationwide by nearly 40% across at least 20 networks according to measurements from IODA and Cloudflare" ([Access Now](https://www.accessnow.org/press-release/kenya-protests-internet-shutdown/)). Safaricom and Airtel blamed two subsea cables ([Internet Society Pulse](https://pulse.internetsociety.org/blog/kenya-internet-disrupted-amidst-protests)); IODA's later analysis found "3 signatures of a government-directed shutdown, 2 signatures of a spontaneous outage" ([IODA](https://ioda.inetintel.cc.gatech.edu/reports/the-kenya-june-25-2024-internet-disruption-subsea-cable-cut-or-shutdown/)). On 25 June 2025 the Communications Authority directed: "All television and radio stations are directed to stop any live coverage of the demonstrations forthwith" ([The Star](https://www.the-star.co.ke/news/2025-06-25-ca-orders-stop-to-live-coverage-of-protests)); the High Court quashed the directive in November 2025 ([Citizen Digital](https://citizen.digital/article/high-court-dismisses-communications-authority-directive-banning-live-broadcast-of-protests-n373697)). On 14 May 2025, "pending the full hearing and determination of the petition", the High Court issued "a conservatory order restraining the respondents … from unlawfully causing, directing, enforcing, or implementing any wholesale shutdown" ([Kenyans.co.ke](https://www.kenyans.co.ke/news/112042-court-orders-communications-authority-kenya-not-shut-down-internet)); it is an interim order, not a final judgment — but a court order doesn't restore your signal in the moment tear gas is fired around you.

**People are traced and taken.** Enforced disappearances "increased by 450% from 10 cases in 2023 to 55 in 2024"; 45 of the 55 victims were male ([Missing Voices Annual Report 2024](https://ke.boell.org/sites/default/files/2025-05/missing-voices-2024-annual-report-2024_compressed-3.pdf)). A March 2026 Law Society of Kenya petition alleges that Safaricom disclosed a suspect's call records to police without a court order and that police used "triangulation data" to locate him ([HapaKenya](https://hapakenya.com/2026/03/11/lsk-sues-safaricom-police-over-systemic-data-breaches-state-sponsored-surveillance/)); police "confirmed that it used CCTV images to track down persons involved in the June protests" ([The Eastleigh Voice](https://eastleighvoice.co.ke/national/88078/how-police-used-cctv-footage-to-arrest-people-involved-in-june-protests), 7 Nov 2024).

The exact moment a person most needs guidance and coordination — caught in tear gas, unsure where's safe, trying to reach family, watching someone get grabbed — is precisely the moment their phone's internet is cut and any cloud-dependent app becomes dead weight.

For Kenya's August 2027 general elections, the Kofi Annan Foundation's Electoral Vulnerability Index 2026–2027 (released June 2026) gives a "predicted probability of any electoral violence" of 84.1% ([Kenya country analysis](https://www.kofiannanfoundation.org/wp-content/uploads/2026/06/Kenya-Country-Analysis-Electoral-Vulnerability-Index-2026-2027.pdf)). This is not a hypothetical scenario — it's a scheduled event with a documented playbook, and no tool built to depend on a live network will be there for it.

## The insight

Kenya has already proven that information infrastructure changes the death toll. The Waki Commission's report documents 1,133 deaths from the 2007–08 post-election violence ([ICTJ summary](https://www.ictj.org/sites/default/files/ICTJ-Kenya-Truth-Accountability-2009-English.pdf)); 2013 was far calmer. A Tufts study for USAID credits a mix of factors, "perhaps most importantly the preparation and preparedness of the security forces", alongside early warning linked to response ([Feinstein International Center, 2013](https://fic.tufts.edu/wp-content/uploads/TUFTS_1385_Kenya_4_online-UPDATED.pdf)); Kenya's early-warning network included the Uwiano Platform for Peace and its "Amani 108 sms platform" ([UNDP Kenya, Annual Report 2013](https://www.undp.org/sites/g/files/zskgke326/files/migration/ke/UNDP-ANNUAL-REPORT-2013.pdf)). Niko Rada extends that same idea to the individual — and fixes its one fatal assumption. Those systems assumed the network was up. Niko Rada is designed to assume it is down.

The enabling technical fact is simple: an open-weights model running *on the device* keeps working when the network is cut, and nothing it processes has anywhere to leave from. That property — not a chat feature bolted onto a cloud API — is the actual safety guarantee, and it's why an open model like Gemma is the right tool rather than a convenience.

## How we used Gemma 4 — and an honest status report

Niko Rada is architected as a Flutter (Dart) client with three Gemma-driven capabilities, each grounded in a curated, source-cited safety corpus rather than the model's general knowledge: **grounded guidance** (panic-button and free-text Q&A, answered only from vetted cards, always cited, always closing with a bilingual disclaimer), **structured extraction** (a messy spoken or typed account of a witnessed incident turned into a strict JSON report matching the Missing Voices/KHRC documentation schema), and **language-aware response** (English, Kiswahili, or Sheng on toggle).

The client-side engine is fully built against `flutter_gemma` + `flutter_gemma_litertlm` — six screens (panic grid, chat, incident logger, settings/language toggle, a resumable model-download flow with a Limited Mode so the app is never a dead end, and the shell/splash), a retrieval layer, and the three prompt templates above, all wired to the real `flutter_gemma` API (`getActiveModel()` → `createChat()` → `generateChatResponseAsync()`). `flutter analyze` passes with zero issues across the codebase.

**What we have not verified: live on-device generation.** We could not get a completed Gemma 4 E2B generation to run to completion in our own development environment before submission — the LiteRT-LM FFI path failed identically in a plain terminal on our Linux dev machine, so this is a real engine/environment issue on our box, not a sandbox artifact, and not something we're papering over. We are reporting this plainly rather than claiming a result we don't have.

To still prove the AI pipeline itself works end-to-end, we built `notebook/notebook.ipynb`, a Kaggle-runnable notebook that loads the **exact same corpus** (`assets/corpus/cards.jsonl`, 41 verified bilingual cards) and the **exact same prompt templates**, ported line-for-line from `lib/prompts/prompts.dart` and `lib/services/rag.dart` — not a parallel reimplementation. It demonstrates, with real model output: grounded, cited answers for all 5 priority panic-button scenarios; the same query answered in English, Kiswahili, and Sheng; the refusal path (an out-of-corpus question returns "no verified guidance" rather than an improvised answer, because retrieval short-circuits before the model is ever called); and incident extraction into the app's exact JSON schema.

**Model actually run on Kaggle:** `google/gemma-4-e2b-it`, 4-bit quantized on a single T4 GPU — the real Gemma 4 E2B, not a smaller fallback. All four demo sections ran clean, top-to-bottom, no errors. Sample results: the tear-gas panic button returned a 6-step grounded answer citing ICRC/EFF and closing with the disclaimer; the same query reproduced correctly in English, Kiswahili, and Sheng; an out-of-corpus query ("best chapati recipe") retrieved zero cards and returned the fixed refusal string without the model ever being called; and a messy spoken-style account of a street abduction parsed into valid JSON matching the app's `IncidentReport` schema, with no fields missing. Full outputs are saved in `notebook/notebook.ipynb`.

## Why on-device, open-weights Gemma matters

Even though we have not yet demonstrated it running on a phone, the architecture is built around one non-negotiable: **a cloud LLM dies the instant the network is cut — precisely the scenario this app exists for.** On-device inference is the only class of tool that survives that moment, and that's a property of the model class, not an implementation detail we could substitute away.

It's also the actual privacy guarantee, not a slogan: no data leaves the device, no server to subpoena, no telco in the inference path — a direct architectural answer to the documented mobile-network and metadata surveillance described above. Gemma 4 E2B's small footprint (~2.6 GB) targets the 6 GB+ RAM class of budget Android phones that most Kenyan students and workers actually own — the population that needs this most, not a flagship-only demo. And because it's open-weights, the model is inspectable — "trust in the technology" is a named risk driver in the EVI report, and an auditable model is a substantive answer to that, not a marketing line.

## Local languages

The three prompt templates carry explicit language instructions for English, Kiswahili, and Sheng — the Nairobi street mix of the two, which is how the target user actually speaks under stress. This is currently **prompt-level only**: we specify register and give Sheng vocabulary hints (*sema, fanya, gari, fiti, mbaya*) mixed with clear Kiswahili for safety-critical terms, verified working in the notebook's trilingual demo. It has **not** been reviewed by a native Sheng speaker for naturalness or for any safety-critical mistranslation, and we're not claiming otherwise — that review is a hard requirement before any real-world release, not a nice-to-have.

## Responsible AI & honest limitations

The corpus is grounded-only and cited: the model answers strictly from 41 vetted knowledge cards (ICRC, EFF Surveillance Self-Defense, Kenya Red Cross, the Constitution of Kenya 2010, KHRC, LSK, IMLU, Amnesty Kenya, KNCHR, Missing Voices) and refuses rather than improvises when nothing relevant is retrieved. Every contact number was checked against the organisation's own site or multiple independent reputable sources; two numbers from an earlier pass were found wrong and corrected, and one organisation (Missing Voices) has no phone hotline at all — we did not invent one. Guidance is de-escalation-biased throughout. The incident logger is local-only, easy to clear, and never auto-transmits.

Limitations, stated plainly: **on-device inference is unverified** — see above. **Device testing is pending real hardware** — our only test phone is 4 GB RAM, below Gemma 4 E2B's floor, so budget-device behaviour (including the Limited Mode fallback path) is unconfirmed. **Sheng is unreviewed**, as above. This tool is scoped to the protest/blackout/targeted-grab band; it does not and cannot protect against organised mass violence.

## Challenges & roadmap

The dominant challenge was the LiteRT-LM FFI engine failing to complete inference in our development environment, discovered late and not resolved before submission — this is the top item for the next session, alongside first real-device verification once 6 GB+ hardware is available. Also cut for time: native Sheng review, a QLoRA fine-tune (unneeded for the current prompting approach), any backend/report-transmission layer, mesh/Bluetooth transport (Briar is advised, not reimplemented), and iOS (LiteRT-LM's Swift API isn't public yet). All are explicit roadmap items, not silent gaps.
