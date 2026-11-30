// Niko Rada web companion: the ONLY module that calls a model.
// Firebase AI Logic (JS SDK 13.4.0, loaded as ES modules from gstatic) with hybrid inference:
// Chrome's built-in model on-device (Prompt API / LanguageModel) or Gemini in the cloud. The SDK does the routing;
// this module only chooses the mode it is allowed to ask for and reports the route it got.
//
// API names below were checked against the 13.4.0 bundle on 30 Nov 2026 (exports: getAI, getGenerativeModel,
// GoogleAIBackend, InferenceMode, InferenceSource; getGenerativeModel(ai, {mode, inCloudParams, onDeviceParams});
// response.inferenceSource; model.initializeDeviceModel(progress => fraction 0..1)).

import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import {
  initializeAppCheck,
  CustomProvider,
  ReCaptchaEnterpriseProvider,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js';
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode,
  InferenceSource,
} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js';

import { checkOnline } from './network.js';
import { resolveMode, availabilityOf, InferenceError, Mode } from './routing.js';

export { InferenceMode, InferenceSource };

export const CLOUD_MODEL = 'gemini-3.5-flash-lite'; // same default as the Android app
const MAX_OUTPUT_TOKENS = 240; // Guide's budget (lib/agent/guide.dart: maxOutputTokens), under the 256 on-device guidance

// English only on-device (Chrome validates en, ja, es, de, fr; Kiswahili is shown from verified cards instead).
const ON_DEVICE_CREATE_OPTIONS = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

let ai = null;
const models = new Map(); // one GenerativeModel per mode

function isLocalhost() {
  return location.hostname === 'localhost' || location.hostname === '127.0.0.1';
}

/**
 * Initialise Firebase, App Check and AI Logic.
 * App Check on localhost: debug mode. The SDK prints a debug token in the DevTools console once; the owner registers
 * it in the Firebase console. The token lives only in this browser's storage and is never written into a file.
 * Hosted: reCAPTCHA Enterprise with the site key from firebase-config.js.
 */
export function init(config) {
  const { recaptchaEnterpriseSiteKey, ...firebaseOptions } = config;
  const app = initializeApp(firebaseOptions);
  if (isLocalhost()) {
    self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
    // In debug mode the provider is bypassed; a no-op provider avoids loading reCAPTCHA on localhost.
    initializeAppCheck(app, {
      provider: new CustomProvider({ getToken: () => Promise.reject(new Error('debug mode only')) }),
      isTokenAutoRefreshEnabled: true,
    });
  } else if (recaptchaEnterpriseSiteKey) {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaEnterpriseSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } else {
    console.warn('No App Check provider configured: cloud calls will be rejected (403).');
  }
  ai = getAI(app, { backend: new GoogleAIBackend() });
}

function modelFor(mode) {
  if (!ai) throw new Error('init() not called');
  if (!models.has(mode)) {
    models.set(
      mode,
      getGenerativeModel(ai, {
        mode,
        inCloudParams: { model: CLOUD_MODEL, generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS } },
        onDeviceParams: { createOptions: ON_DEVICE_CREATE_OPTIONS },
      }),
    );
  }
  return models.get(mode);
}

/** Chrome's own view of the on-device model: 'available' | 'downloadable' | 'downloading' | 'unavailable' | 'no-api'. */
// Chrome's availability() can take a long time on a fresh profile; never let a status check block an answer.
const AVAILABILITY_TIMEOUT_MS = 3000;
// A model call that hangs must not leave the person staring at a spinner: give up and show verified cards.
const GENERATE_TIMEOUT_MS = 60000;

export async function onDeviceAvailability() {
  if (typeof self.LanguageModel === 'undefined') return 'no-api';
  try {
    const timeout = new Promise((resolve) => setTimeout(() => resolve('unknown'), AVAILABILITY_TIMEOUT_MS));
    return await Promise.race([self.LanguageModel.availability(ON_DEVICE_CREATE_OPTIONS), timeout]);
  } catch (e) {
    console.warn('LanguageModel.availability failed', e);
    return 'unavailable';
  }
}

/** Starts the on-device model download. Must be called from a user gesture (click). */
export async function downloadOnDeviceModel(onProgress) {
  await modelFor(InferenceMode.ONLY_ON_DEVICE).initializeDeviceModel((fraction) => onProgress?.(fraction));
}

/**
 * One single-turn generation. Returns {text, route: 'on_device'|'in_cloud', mode, latencyMs}.
 * Throws the SDK's AIError on failure (callers map it to limited mode).
 */
export async function generate(prompt, mode) {
  const t0 = performance.now();
  const result = await modelFor(mode).generateContent(prompt);
  const response = result.response;
  return {
    text: response.text(),
    route: response.inferenceSource, // InferenceSource.ON_DEVICE ('on_device') or IN_CLOUD ('in_cloud')
    mode,
    latencyMs: Math.round(performance.now() - t0),
  };
}

/** Loads web/firebase-config.js and explains exactly what is wrong if it can't be used. */
export async function loadFirebaseConfig() {
  let mod;
  try {
    mod = await import('./firebase-config.js');
  } catch (e) {
    throw new Error('web/firebase-config.js not found or has a syntax error (copy firebase-config.example.js). ' + e.message);
  }
  const c = mod.firebaseConfig;
  if (!c) throw new Error("web/firebase-config.js must say 'export const firebaseConfig = { ... }' (the 'export' is required)");
  const missing = ['apiKey', 'projectId', 'appId'].filter((k) => !c[k] || String(c[k]).includes('<'));
  if (missing.length) throw new Error(`web/firebase-config.js is missing values for: ${missing.join(', ')}`);
  return c;
}

export function isReady() {
  return ai !== null;
}

/**
 * The adapter the Ask flow (flow.js) uses. Consent is read on every call, so revoking it applies to the next request.
 * @param {() => boolean} getConsent
 */
export function makeInferenceAdapter(getConsent) {
  let lastOnDeviceStatus = 'unknown';
  return {
    // Called at the start of every request (flow.js), so the network is re-checked each time.
    async availability() {
      const [status, online] = await Promise.all([onDeviceAvailability(), checkOnline()]);
      lastOnDeviceStatus = status;
      return availabilityOf({
        online,
        onDeviceStatus: lastOnDeviceStatus,
        cloudConsent: getConsent(),
        error: isReady() ? null : 'FIREBASE_NOT_CONFIGURED',
      });
    },

    async generate(prompt, { preference }) {
      if (!isReady()) throw new InferenceError('FIREBASE_NOT_CONFIGURED', 'Firebase is not set up');
      const mode = resolveMode(preference, getConsent());
      if (mode === null) throw new InferenceError('NO_CONSENT', 'cloud-only request without consent');
      if (mode === Mode.ONLY_IN_CLOUD && !navigator.onLine) throw new InferenceError('OFFLINE', 'offline');
      try {
        let timer;
        const timeout = new Promise((_, reject) => {
          timer = setTimeout(() => reject(new InferenceError('TIMEOUT', `no reply in ${GENERATE_TIMEOUT_MS / 1000} s`)), GENERATE_TIMEOUT_MS);
        });
        const r = await Promise.race([generate(prompt, mode), timeout]).finally(() => clearTimeout(timer));
        return { ...r, fallbackReason: fallbackReason(mode, r.route, lastOnDeviceStatus) };
      } catch (e) {
        const onDeviceReady = lastOnDeviceStatus === 'available';
        if (!onDeviceReady && !(await checkOnline())) throw new InferenceError('NO_ROUTE', 'offline, no on-device model');
        throw new InferenceError('MODEL_ERROR', `${e?.code ?? e?.name ?? 'error'}: ${e?.message ?? e}`);
      }
    },
  };
}

/** Why the cloud served a request that preferred on-device (shown next to the route badge). */
function fallbackReason(mode, route, onDeviceStatus) {
  if (route !== 'in_cloud' || mode !== Mode.PREFER_ON_DEVICE) return null;
  switch (onDeviceStatus) {
    case 'no-api': return 'this browser has no on-device model API';
    case 'unavailable': return 'on-device model not supported on this device';
    case 'downloadable': return 'on-device model not downloaded yet';
    case 'downloading': return 'on-device model still downloading';
    default: return 'on-device model could not answer';
  }
}
