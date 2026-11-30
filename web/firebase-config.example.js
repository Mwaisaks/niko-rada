// Copy to firebase-config.js (gitignored) and fill in from:
// Firebase console → Project settings → General → Your apps → Web app → SDK setup and configuration → Config.
// Format: keep this file an ES module with the NAMED export below ('export const firebaseConfig = { ... }').
// Paste only the object's values: no 'import' lines, no initializeApp()/getAnalytics() calls from the console snippet.
// measurementId may be included (it is ignored; Analytics is not loaded).
// These are public client identifiers, not secrets, but this repo keeps the real file out of git until the owner
// approves publishing it. NEVER put an App Check debug token, a password or a service-account key here.
export const firebaseConfig = {
  apiKey: '<web-api-key>',
  authDomain: '<project-id>.firebaseapp.com',
  projectId: '<project-id>',
  storageBucket: '<project-id>.firebasestorage.app',
  messagingSenderId: '<sender-id>',
  appId: '<web-app-id>',
  // Only for the hosted version (App Check with reCAPTCHA Enterprise). Leave empty for localhost.
  recaptchaEnterpriseSiteKey: '',
};
