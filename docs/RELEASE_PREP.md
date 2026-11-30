# Release prep: signed judge APK, release notes, Firebase/Cloud console checks (29 Nov 2026)

Keystore (owner's): **`/home/<your-username>/keystores/niko-rada/niko-rada-release.jks`**, alias **`niko-rada-release`**. Every command below uses these.

## Checklist
- [x] 1. Create the keystore: `/home/<your-username>/keystores/niko-rada/niko-rada-release.jks`, alias `niko-rada-release` (section A; done by the owner).
- [ ] 2. Back up the keystore **file** and its **password separately** (e.g. file on an encrypted USB / cloud drive,
      password in a password manager). Never in the repo, never together.
- [ ] 3. Add the `android/local.properties` lines (section B).
- [ ] 4. Build with the password from the hidden prompt (section B).
- [ ] 5. `apksigner` check: signer is your keystore (not "Android Debug"), app is debuggable (section B).
- [ ] 6. Register the new SHA-1 on the Firebase API key if it is restricted (section C).
- [ ] 7. Install on the A16 from a clean state (section C, last step).
- [ ] 8. Run rows 1–12 of `docs/TEST_MATRIX.md`.
- [ ] 9. Console checks (section D), then the owner confirms → publish the GitHub release (section E).

Nothing is published before step 9. No APK is ever committed.

No secret values go in this file, the repo, the release notes or the Devpost form.

---

## A. Keystore (owner; already created)

`/home/<your-username>/keystores/niko-rada/niko-rada-release.jks`, alias `niko-rada-release`. Outside the repo. Back up the file and its password separately (losing it means a new SHA-1
and re-registering).

Check the alias and print the SHA-1 (asks for the password; prints no secret):

```bash
keytool -list -v -keystore /home/<your-username>/keystores/niko-rada/niko-rada-release.jks -alias niko-rada-release | grep -E "Alias name|SHA1"
```

## B. Build the signed judge APK

### `android/local.properties` (gitignored; add these lines, keep the existing `sdk.dir` / `flutter.sdk` lines)

```properties
nikoRada.keystorePath=/home/<your-username>/keystores/niko-rada/niko-rada-release.jks
nikoRada.keyAlias=niko-rada-release
nikoRada.judgeBuild=true
nikoRada.appCheckDebugToken=<the App Check debug token registered in the Firebase console>
```

`keystorePath` must be absolute (Gradle does not expand `~`). Passwords are **never** read from a file: `build.gradle.kts` takes them from the
environment only.

### Build command (from the repo root)

```bash
read -rs "NIKO_RADA_KEYSTORE_PASSWORD?Keystore password: " && export NIKO_RADA_KEYSTORE_PASSWORD && echo
flutter clean && flutter pub get
flutter build apk --release --target-platform android-arm64
unset NIKO_RADA_KEYSTORE_PASSWORD
```

(`read -rs "VAR?prompt"` is zsh syntax; it keeps the password out of shell history. In bash: `read -rsp "Keystore
password: " NIKO_RADA_KEYSTORE_PASSWORD`.) `NIKO_RADA_KEY_PASSWORD` is only needed if the key password differs from
the store password.

Output: `build/app/outputs/flutter-apk/app-release.apk`. If Gradle prints
`niko_rada: release keystore not configured; signing release with the debug keystore.`, a path, alias or password is
wrong: **stop, don't ship that APK.**

### Check the APK before installing

```bash
APK=build/app/outputs/flutter-apk/app-release.apk
BT=$(ls -d ~/Android/Sdk/build-tools/* | tail -1)
$BT/apksigner verify --print-certs "$APK" | grep -E "Signer #1 certificate (DN|SHA-1)"   # your keystore, not "Android Debug"
$BT/aapt dump badging "$APK" | grep -E "application-debuggable|package:"                 # debuggable must be present
ls -la --block-size=M "$APK"
```

Expected: the certificate DN is the one you entered in `keytool` (not `CN=Android Debug`), `application-debuggable`
is listed (needed for the App Check debug provider), package `com.nikorada.niko_rada`, size around 19 MB.

## C. If the Firebase API key is restricted to Android apps

The new keystore has a **new SHA-1**. If the "Android key (auto created by Firebase)" is restricted to
`com.nikorada.niko_rada` + the old (debug) SHA-1, cloud calls from the new APK will fail with 403.
1. Get the SHA-1 from the `apksigner` output above.
2. Google Cloud console → **APIs & Services → Credentials** → "Android key (auto created by Firebase)" →
   **Application restrictions: Android apps** → **Add** package `com.nikorada.niko_rada` + the new SHA-1 → **Save**.
   Keep the old entry until the new APK is verified, then remove it.
3. Optional: Firebase console → **Project settings → Your apps → Android app → Add fingerprint** (SHA-1). Not needed for
   Firebase AI Logic itself.
If the key is not restricted, skip this. Source: `docs/RESEARCH_JUDGE_BUILD.md` (c).

Then install on the A16 from a clean state (`adb uninstall com.nikorada.niko_rada; adb install "$APK"`) and run
rows 1–12 of `docs/TEST_MATRIX.md`.

## D. Console checks before publishing

Status of each step: **[docs]** = read on the linked page on 29 Nov; **[unconfirmed]** = not found in the docs read,
check on screen.

### D1. Confirm no billing account is linked (Spark plan)
1. Open https://console.cloud.google.com/billing/projects ("My projects" tab under Billing). Find the project. The
   **Billing account** column must read **"Billing is disabled"**. [docs:
   https://docs.cloud.google.com/billing/docs/how-to/modify-project]
2. Cross-check: Firebase console → bottom-left plan label / **Usage and billing** should say **Spark**. [unconfirmed
   click path]
3. If a billing account *is* linked and you don't want one: on the My projects row, **⋮ (Actions) → Disable billing →
   Disable billing**. This downgrades the Firebase project to Spark. [docs: same page]
Why it matters: on Spark the Gemini Developer API runs on the free tier, so an extracted token can burn quota but
cannot create a bill. [docs: https://firebase.google.com/docs/ai-logic/pricing]

### D2. Lower the per-user rate limit (Firebase AI Logic API)
Default: **100 requests per minute per user**, project-wide, one value for all users; over the limit returns HTTP 429.
[docs: https://firebase.google.com/docs/ai-logic/quotas]
1. Open `https://console.cloud.google.com/apis/library/firebasevertexai.googleapis.com?project=<PROJECT_ID>` →
   **Manage**.
2. Tab **Quotas & System Limits**.
3. Filter with the filter tool (don't paste): `Generate content requests`, plus the region dimension the page shows.
4. Tick the row → row menu (⋮) → **Edit quota** → **New value** (suggestion: **10** per user per minute; one answer
   uses 1–2 requests) → **Done** → **Submit request**.
   [docs: steps 1–4 on the quotas page above. Whether a decrease applies at once or needs review: unconfirmed; check that
   the new value shows in the table.]
Project-level limits of the Gemini Developer API free tier are set by Google
(https://ai.google.dev/gemini-api/docs/rate-limits, not read); increases need a paid tier.

### D3. Alerts on usage
- **Budget alerts need a billing account**, so on Spark there is nothing to attach one to. [docs: budgets live on a
  billing account, https://docs.cloud.google.com/billing/docs/how-to/budgets; "impossible on Spark" itself is
  unconfirmed.] Skip unless you link billing, and don't link billing for this.
- **Quota usage alert** (preferred): https://console.cloud.google.com/iam-admin/quotas → **Filter → Service → Firebase AI
  Logic API** → on the quota row, **⋮ (More actions) → Create usage alert** → choose an **email** notification channel
  → **Create**. Only supported for project-level quotas. [docs:
  https://docs.cloud.google.com/docs/quotas/set-up-quota-alerts. Unconfirmed: that it is offered on the per-user AI Logic
  quota, and that it works on Spark. If the menu item is missing, use the next point.]
- **Watch the metrics instead:** API page → **Manage → Metrics** for the Firebase AI Logic API (only requests from our
  SDK) and the Generative Language API (all requests). Firebase console → **AI Logic → Monitoring** shows the last 14
  days. [docs: https://firebase.google.com/docs/ai-logic/monitoring] Check it daily during judging (10–16 Dec).
- If the token is abused: revoke it in **App Check → Apps → ⋮ → Manage debug tokens** and issue a new judge APK. This
  breaks the published APK, so only do it if usage is clearly abusive.

Keep until at least **16 Dec 2026**: the Firebase project, the API enabled, the debug token, the free tier.

## E. GitHub release notes (draft; publish only after the owner confirms)

Tag: `v1.0.0-buildhybridai` on the submitted commit. Asset: `niko-rada-judge.apk` (renamed `app-release.apk`).

```markdown
## Niko Rada — #BuildHybridAI 2026 judge build

Android 8.0+ (arm64). Install by allowing installs from your browser or file manager, then open Niko Rada.

- Phones on the ML Kit GenAI supported-device list (https://developers.google.com/ml-kit/genai) can answer with Gemini
  Nano on-device. Other phones use Gemini in the cloud after you allow it in the consent sheet, or limited mode
  (verified cards and contacts, no AI).
- Try: "tear gas, my eyes are burning", "police wameshika rafiki yangu", "what's the weather" (refused).
- Airplane mode on a phone without Nano shows limited mode.

**Security note for this build.** This is a hackathon test build. It is debuggable and contains a Firebase App Check
**debug token** as an Android string resource, so App Check accepts it without Play Integrity. Anyone who unpacks the
APK can extract that token and send requests to this project's Firebase AI Logic endpoint. The project has no billing
account (free tier) and a reduced per-user rate limit, and the token will be revoked after judging ends (after 16 Dec
2026). Do not use this build as a model for a production release; a real release would use the Play Integrity
provider and a non-debuggable build.

No personal data is collected. Cloud use is off until you allow it, and you can revoke it in Settings.

Source: this repository (Apache-2.0). Built from commit `<sha>`.
```
