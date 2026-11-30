// The Ask flow: out-of-corpus gate → pre-flight route check → one Guide call → strict validation.
// Port of lib/agent/answer_flow.dart. No Firebase import: the model is reached only through the injected
// `inference` adapter, which app.js builds on top of inference.js (the only module that calls a model).
//
// inference adapter shape:
//   availability(): Promise<availabilityOf(...)>                       (routing.js)
//   generate(prompt, {preference, maxOutputTokens}): Promise<{text, route, mode, latencyMs, fallbackReason}>
//       throws InferenceError {code}

import { GUIDE, buildGuidePrompt, validateGuide, GuideValidationError } from './agent.js';
import { Preference } from './routing.js';

export const EMERGENCY_CONTACTS_CARD_ID = 'contacts-001';

export const LimitedReason = Object.freeze({
  noRoute: 'noRoute', // offline and no on-device model
  offline: 'offline', // the request needs the cloud and the device is offline
  noConsent: 'noConsent', // only the cloud could answer and consent is off
  notConfigured: 'notConfigured',
  modelUnavailable: 'modelUnavailable',
  modelOutputRejected: 'modelOutputRejected',
  modelNotCovered: 'modelNotCovered',
});

/** English generation may run on-device; Kiswahili/Sheng generation is cloud-only (on-device is validated for English). */
export function guidePreferenceFor(lang) {
  return lang === 'en' ? Preference.preferOnDevice : Preference.onlyInCloud;
}

export class AnswerFlow {
  /** buildPrompt is replaceable so eval.html can compare prompt wordings; the gate and validator are not. */
  constructor(inference, rag, buildPrompt = buildGuidePrompt) {
    this.inference = inference;
    this.rag = rag;
    this.buildPrompt = buildPrompt;
  }

  /**
   * Returns one of:
   *   {kind: 'refused', contacts}
   *   {kind: 'guided', text, steps, citedIds, cards, contacts, route, mode, latencyMs, fallbackReason}
   *   {kind: 'limited', reason, cards, contacts, detail?}
   */
  async answer(query, lang = 'en') {
    // 1. Gate first: off-topic input never reaches an availability check or a model.
    const cards = query.trim().length === 0 ? [] : this.rag.retrieveTopK(query, GUIDE.maxCards);
    if (cards.length === 0) return { kind: 'refused', contacts: this.contactsFor([]) };

    // 2. Pre-flight: no allowed route → limited mode straight away (no failed call, no spinner).
    const preference = guidePreferenceFor(lang);
    const a = await this.inference.availability();
    const needsCloud = preference === Preference.onlyInCloud;
    const routeOk = needsCloud ? a.canUseCloud : a.anyRoute;
    if (!routeOk) return this.#limited(preflightReason(a, needsCloud), cards);

    // 3. One grounded, single-turn call. Anything but a validated answer → limited mode.
    let r;
    try {
      r = await this.inference.generate(this.buildPrompt(query, cards, lang), {
        preference,
        maxOutputTokens: GUIDE.maxOutputTokens,
      });
    } catch (e) {
      return this.#limited(errorReason(e?.code), cards, `${e?.code ?? 'ERROR'}: ${e?.message ?? e}`);
    }
    try {
      const v = validateGuide(r.text, cards);
      if (v === null) return this.#limited(LimitedReason.modelNotCovered, cards, null, r);
      return {
        kind: 'guided',
        text: v.text,
        steps: v.text.split('\n'),
        citedIds: v.citedIds,
        cards,
        contacts: this.contactsFor(cards),
        route: r.route,
        mode: r.mode,
        latencyMs: r.latencyMs,
        fallbackReason: r.fallbackReason ?? null,
      };
    } catch (e) {
      if (!(e instanceof GuideValidationError)) throw e;
      console.warn('[NikoRada] model output rejected:', e.reason); // raw output is never shown
      return this.#limited(LimitedReason.modelOutputRejected, cards, e.reason, r);
    }
  }

  #limited(reason, cards, detail = null, result = null) {
    return {
      kind: 'limited',
      reason,
      cards: cards.slice(0, GUIDE.maxCards),
      contacts: this.contactsFor(cards),
      detail,
      route: result?.route ?? null,
    };
  }

  /** The emergency contacts card always, first; then any contacts cards among `cards`. */
  contactsFor(cards) {
    const emergency = this.rag.cardById(EMERGENCY_CONTACTS_CARD_ID);
    return [
      ...(emergency ? [emergency] : []),
      ...cards.filter((c) => c.domain === 'contacts' && c.id !== EMERGENCY_CONTACTS_CARD_ID),
    ];
  }
}

function preflightReason(a, needsCloud) {
  if (a.error !== null) return LimitedReason.notConfigured;
  if (!a.online) return needsCloud && a.onDeviceReady ? LimitedReason.offline : LimitedReason.noRoute;
  return LimitedReason.noConsent;
}

function errorReason(code) {
  switch (code) {
    case 'NO_ROUTE': return LimitedReason.noRoute;
    case 'OFFLINE': return LimitedReason.offline;
    case 'NO_CONSENT': return LimitedReason.noConsent;
    case 'FIREBASE_NOT_CONFIGURED': return LimitedReason.notConfigured;
    default: return LimitedReason.modelUnavailable;
  }
}

// Fixed UI text (lib/agent/answer_flow.dart: AgentText). Sheng uses the Kiswahili text.
const sw = (lang) => lang === 'sw' || lang === 'sheng';

export const Text = {
  limitedBanner(reason, lang) {
    switch (reason) {
      case LimitedReason.noRoute:
        return sw(lang)
          ? 'Hakuna mtandao, na kifaa hiki hakiwezi kuendesha AI ya ndani. Tunaonyesha mwongozo uliothibitishwa kutoka maktaba.'
          : "No connection, and this device can't run the on-device AI. Showing verified guidance from the library.";
      case LimitedReason.offline:
        return sw(lang)
          ? 'Hakuna mtandao. Tunaonyesha mwongozo uliothibitishwa wa Kiswahili kutoka maktaba.'
          : 'No connection. Showing verified guidance from the library.';
      case LimitedReason.noConsent:
        return sw(lang)
          ? 'Tunaonyesha mwongozo uliothibitishwa kutoka maktaba. AI ya mtandaoni haitumiki bila idhini yako.'
          : 'Showing verified guidance from the library. Cloud AI is not used without your permission.';
      default:
        return sw(lang)
          ? 'AI haikuweza kutoa jibu lililothibitishwa. Tunaonyesha mwongozo uliothibitishwa kutoka maktaba.'
          : "The AI couldn't give a verified answer. Showing verified guidance from the library.";
    }
  },
  refusal(lang) {
    return sw(lang)
      ? 'Sina taarifa ya hilo katika maktaba yangu. Ikiwa mtu yuko hatarini, wasiliana na msaada hapa chini.'
      : "I don't have that in my library. If someone is in danger, contact the help below.";
  },
  disclaimer(lang) {
    return sw(lang)
      ? 'Mwongozo tu, si dhamana. Si ushauri wa kisheria au kimatibabu.'
      : 'Guidance only, not a guarantee. Not legal or medical advice.';
  },
};
