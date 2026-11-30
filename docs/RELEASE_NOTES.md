## Niko Rada: #BuildHybridAI 2026 judge build

Android 8.0+ (arm64). Download `niko-rada-judge.apk`, allow installs from your browser or file manager, then open Niko Rada.

- **Phones without Gemini Nano** use Gemini in the cloud after you allow it in the consent sheet. Otherwise they show
  limited mode: verified cards and contacts, no AI.
- **Phones on the [ML Kit GenAI supported-device list](https://developers.google.com/ml-kit/genai)** should be able to
  answer on-device. We had no supported phone, so **this path has not been tested on one**. We showed on-device
  inference in the web companion (desktop Chrome on a laptop), not on a phone.
- Try: "tear gas, my eyes are burning", "police wameshika rafiki yangu", "what's the weather" (refused).
- Airplane mode on a phone without Nano shows limited mode.
- **Tested on a Galaxy A16 (no Gemini Nano), 30 Nov:** this signed APK passed our checks of airplane mode, no consent,
  cloud answers after consent, off-topic refusal, Log, Back, full verified cards and My people.
- **My people** keeps up to 3 trusted contacts on the phone. Call opens the dialer, and Text opens the SMS app with an
  editable draft. Nothing is called or sent automatically. Please use made-up contacts when testing.
- **Log:** text the AI didn't use can be saved as written.
- Each cited source on an AI answer has **Read the full verified card**. Back returns to the previous tab.
- Android backup is off, and app data is excluded from cloud backup and device transfer. The app adds no encryption of
  its own.
- Web companion: build from source with `web/README.md`.

### Security warning: test build only
This APK is **debuggable** and contains a Firebase App Check **debug token**, so App Check accepts it without Play
Integrity. Anyone who unpacks the APK can **extract that token** and use it to send requests to this project's Firebase
AI Logic endpoint. Don't enter real personal details, and uninstall it after judging. The token will be revoked after
judging ends (after 16 Dec 2026), and cloud answers in this build will then stop working. A real release would use Play
Integrity and a non-debuggable build.

No account is needed. Questions go to Gemini in the cloud only after you allow it, and you can revoke that in Settings.

### Verify the download
- SHA-256: `1aff9b69bfc023b3a5416a87a34c27b841305067034f6c3b8be6afa1e0cd0303`
- Size: 19,853,955 bytes (about 20 MB)
- Signer: `CN=Niko Rada`, certificate SHA-1 `aba6a3639158e990c356437aa8f12b375a25ae14`

Guidance only, not a guarantee. Not legal or medical advice. Source: this repository at this tag (Apache-2.0).
