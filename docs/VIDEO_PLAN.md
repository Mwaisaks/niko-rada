# Demo video plan (target 2:45, hard limit 3:00, English)

Earlier draft. The final video may differ.

Public on YouTube, no music, no third-party logos. Text in quotes is the narration (about 270 words).

## Set up before recording

**Laptop (web):**
1. Serve `web/` on localhost, open `http://localhost:8080/index.html`, press Ctrl+Shift+R, choose English.
2. Wait for **On-device AI ready**. Leave **Cloud AI: off**. Tap Tear Gas once as a warm-up, then reload **while online**
   (the page and the Firebase SDK must be loaded before you go offline). Do not reload after that.
3. Go offline. **Best: turn Wi-Fi off** (off camera; the network name is personal). The chip now turns to **Offline**
   within about 8 seconds, even with Docker running, and no DevTools are needed.
   **Backup: DevTools → Network → Offline.** It blocks only that tab's requests and only while DevTools is open. Undock
   it into a separate window you don't record. Say "the page is offline", not "Wi-Fi is off".
4. Press F11 and record only the page.

**Galaxy A16 (Android):** the signed APK, clean install, English, consent not given. Do Not Disturb on, notifications
cleared, battery charged. Film one full rehearsal of each shot first.

## Shots

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:20 | Title card "Niko Rada", then text: "connectivity dropped nationwide by nearly 40% across at least 20 networks" with "Source: Access Now, citing IODA and Cloudflare, 25 June 2024" | "On the twenty-fifth of June 2024, during protests in Kenya, connectivity dropped nationwide by nearly forty percent across at least twenty networks, according to IODA and Cloudflare measurements cited by Access Now. The moment people need safety guidance is the moment a cloud-only app can fail." |
| 0:20–0:33 | A16: home screen with the panic tiles | "Niko Rada gives short safety steps from forty-one verified cards. It's a Flutter and Kotlin Android app, with a web companion, using Firebase AI Logic hybrid inference." |
| 0:33–1:00 | A16 in airplane mode: status strip "Offline · verified library only" → **Tear Gas** → limited banner, verified card, 999/112 bar | "This Galaxy A16 can't run Gemini Nano. In airplane mode, neither AI route is available. The app doesn't leave you waiting or make something up. It opens limited mode, with verified cards and emergency contacts, and no AI." |
| 1:00–1:35 | A16 online: **Tear Gas** → **Allow cloud AI** → consent sheet (hold 3 s) → **Allow** → answer. Hold on "Answered by cloud AI", the fallback reason and a citation | "Back online, cloud AI is still off until I allow it. The consent sheet explains what is sent, and I can turn it off at any time. Now Gemini answers through Firebase AI Logic. The badge shows that the cloud answered, and why. Every step cites a verified card." |
| 1:35–2:15 | **Hero shot.** Web page, chips **Offline**, **On-device AI ready**, **Cloud AI: off** → **Tear Gas** → cited steps. Zoom on the green **On device** badge and hold 4 s | "This is the web companion in desktop Chrome. It's offline and cloud AI is off. I tap Tear Gas. Firebase AI Logic uses Chrome's built-in model on this laptop. The green badge comes from the SDK's inference source: on device. The app checks that answer before showing it. If a check fails, it shows the verified cards instead." |
| 2:15–2:25 | Web page, still offline: type "best chapati recipe" → refusal, **No AI used** | "Off-topic questions are refused before they reach a model." |
| 2:25–2:45 | Text card: "On-device shown on Chrome desktop, not on a phone", repository URL, "Guidance only, not a guarantee" | "To be clear: we showed on-device AI in desktop Chrome, not on a phone. The Android on-device path is built, but we had no supported phone to test it on. Niko Rada is open source. Guidance when the network isn't there." |

**Hero button:** use **Tear Gas**. **Don't film Reach My People on the web**: in the one evaluation run, its reply was
rejected and the verified cards were shown. The five replies that passed took 21–37 s, so expect a wait. Those runs
were **online** with cloud AI off, so this take has to show offline itself. Don't quote 5 of 6 as a reliability rate.

**Optional, only if the rehearsal is under 2:45 (about 8 s, after the A16 limited-mode shot):** My people with one
**made-up** contact → **Text** → the draft in the SMS app. Don't send it, and don't show real messages or contacts. Say:
"My people keeps up to three trusted contacts on this phone. Text opens a draft that I can edit. Nothing is sent
automatically."

**Waiting on the model:** if you cut the wait in the hero shot, put "wait shortened" on screen and keep the real time in
milliseconds next to the badge in frame. Never join one take's tap to another take's answer.

**If the hero answer falls back to verified cards:** don't film that as an on-device answer. Try Tear Gas
again. If it still fails, film `web/probe.html` offline (ON DEVICE, `inferenceSource=on_device`), crop
out the **Firebase** line (it shows the project ID), and replace the hero narration with: "This is our test page in
desktop Chrome, offline. Firebase AI Logic used Chrome's built-in model to classify this message. The SDK reports: on
device. It's a short classification, not a full safety answer."

## Claims

**Fine to say**
- On-device inference ran through Firebase AI Logic in desktop Chrome on a laptop (`inferenceSource = on_device`).
- The A16 shows the cloud route with consent, and limited mode offline.
- The Android on-device path is built but not tested on a supported phone.
- The only statistic is the Access Now one, with its source on screen.

**Don't say**
- That on-device was shown on a phone, or that the laptop proves the Android path works.
- That Chrome ran Gemini Nano. Say "Chrome's built-in model".
- "Always works offline" or "never wrong". The checks reduce bad answers; they don't guarantee correctness.
- Any users, partners, endorsements or outcomes, or any other statistic.

## Keep off screen
- The **DevTools Console** (it prints the App Check debug token) and the **Network** request list (its URLs and headers
  can include the API key).
- `firebase-config.js`, `local.properties`, the Firebase and Google Cloud consoles, project IDs, terminals, logcat.
- Passwords, the keystore, file paths with your username, Wi-Fi names, email, bookmarks, other tabs, profile picture,
  notifications, phone numbers other than the app's public contacts. Don't place a call.
- Third-party logos: organisation, browser, Google, Firebase, phone maker and carrier. Use F11 and crop the phone's
  status bar where you can, but keep the app's own offline status in frame. Saying product names is fine.

## Before uploading
- [ ] Under 3:00, English, and the audio is clear.
- [ ] The offline chip, the on-device badge and "Answered by cloud AI" are readable at 720p.
- [ ] Watched once, pausing on every cut, for the items above.
- [ ] The video is **Public** and opens in a private window.
