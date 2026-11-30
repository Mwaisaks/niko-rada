// Explicit, revocable consent for cloud inference. DEFAULT: NOT GRANTED.
// Port of lib/inference/cloud_consent.dart (CloudConsentStore):
// - stored locally as `v<version>|<ISO-8601 UTC>`; anything else (missing, malformed, older version) = not granted;
// - bumping CURRENT_VERSION (the consent text changed) voids earlier consent, so the user is asked again;
// - revoking applies to the next request (inference.js reads `granted` on every call);
// - if storage is blocked or throws (private window, blocked site data), consent is simply not granted.

export const CURRENT_VERSION = 1;
const KEY = 'niko_rada.cloud_consent';

/** Storage that never throws: failures read as "nothing stored". */
export function safeStorage(backing = globalThis.localStorage) {
  return {
    get(k) { try { return backing?.getItem(k) ?? null; } catch { return null; } },
    set(k, v) { try { backing?.setItem(k, v); return true; } catch { return false; } },
    remove(k) { try { backing?.removeItem(k); } catch { /* ignore */ } },
  };
}

export class ConsentStore {
  constructor(storage = safeStorage()) {
    this.storage = storage;
    this.grantedAt = parse(storage.get(KEY));
    this.listeners = new Set();
  }

  get granted() {
    return this.grantedAt !== null;
  }

  /** Returns false if the choice could not be saved (it still applies for this page session). */
  grant(now = new Date()) {
    this.grantedAt = new Date(now.getTime());
    const saved = this.storage.set(KEY, `v${CURRENT_VERSION}|${this.grantedAt.toISOString()}`);
    this.#notify();
    return saved;
  }

  revoke() {
    this.storage.remove(KEY);
    this.grantedAt = null;
    this.#notify();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  #notify() {
    for (const fn of this.listeners) fn(this.granted);
  }
}

function parse(raw) {
  if (typeof raw !== 'string') return null;
  const parts = raw.split('|');
  if (parts.length !== 2 || parts[0] !== `v${CURRENT_VERSION}`) return null;
  const d = new Date(parts[1]);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Consent sheet text (lib/ui/consent_sheet.dart), adapted from "phone" to "device/browser" for the web.
export const ConsentText = {
  en: {
    title: 'Allow cloud AI?',
    points: [
      'By default, Niko Rada uses only the AI built into this browser, or the verified library.',
      "If you allow it, the text you type and the 2 matching library cards are sent to Google's Gemini (through Firebase) to produce an answer.",
      'Leave out names, places and phone numbers unless you want them sent.',
      'Generated answers in Kiswahili and Sheng need the cloud AI.',
      'You can turn this off at any time with the Cloud AI switch at the top.',
    ],
    allow: 'Allow',
    decline: 'Not now',
    revoke: 'Turn off cloud AI',
  },
  sw: {
    title: 'Ruhusu AI ya mtandaoni?',
    points: [
      'Kwa chaguo-msingi, Niko Rada hutumia AI iliyo ndani ya kivinjari hiki tu, au maktaba iliyothibitishwa.',
      'Ukiruhusu, maelezo uliyoandika na kadi 2 za maktaba zinazohusiana hutumwa kwa Gemini ya Google (kupitia Firebase) ili kupata jibu.',
      'Usiandike majina, mahali au nambari za simu isipokuwa unataka zitumwe.',
      'Majibu ya Kiswahili na Sheng yanahitaji AI ya mtandaoni.',
      'Unaweza kuzima hili wakati wowote kwa kitufe cha AI ya mtandaoni juu.',
    ],
    allow: 'Ruhusu',
    decline: 'Sio sasa',
    revoke: 'Zima AI ya mtandaoni',
  },
};
