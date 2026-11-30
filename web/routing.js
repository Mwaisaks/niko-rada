// Routing rules for the web companion. Pure JS, no Firebase import (testable in Node).
// Port of resolveMode (lib/inference/hybrid_inference_service.dart) and InferenceAvailability
// (lib/inference/inference_service.dart). The Firebase SDK does the actual on-device/cloud routing; these rules only
// decide which mode the app is ALLOWED to ask for, given the user's cloud consent.

export const Preference = Object.freeze({
  preferOnDevice: 'preferOnDevice',
  onlyOnDevice: 'onlyOnDevice',
  preferInCloud: 'preferInCloud',
  onlyInCloud: 'onlyInCloud',
});

// Values equal the SDK's InferenceMode strings (checked in firebase-ai.js 13.4.0).
export const Mode = Object.freeze({
  PREFER_ON_DEVICE: 'prefer_on_device',
  ONLY_ON_DEVICE: 'only_on_device',
  PREFER_IN_CLOUD: 'prefer_in_cloud',
  ONLY_IN_CLOUD: 'only_in_cloud',
});

/**
 * | preference     | consent | mode sent        |
 * |----------------|---------|------------------|
 * | preferOnDevice | yes     | PREFER_ON_DEVICE |
 * | preferOnDevice | no      | ONLY_ON_DEVICE   |
 * | onlyOnDevice   | any     | ONLY_ON_DEVICE   |
 * | preferInCloud  | yes     | PREFER_IN_CLOUD  |
 * | preferInCloud  | no      | ONLY_ON_DEVICE   |
 * | onlyInCloud    | yes     | ONLY_IN_CLOUD    |
 * | onlyInCloud    | no      | null (NO_CONSENT)|
 */
export function resolveMode(preference, cloudConsent) {
  if (!cloudConsent) return preference === Preference.onlyInCloud ? null : Mode.ONLY_ON_DEVICE;
  switch (preference) {
    case Preference.preferOnDevice: return Mode.PREFER_ON_DEVICE;
    case Preference.onlyOnDevice: return Mode.ONLY_ON_DEVICE;
    case Preference.preferInCloud: return Mode.PREFER_IN_CLOUD;
    case Preference.onlyInCloud: return Mode.ONLY_IN_CLOUD;
    default: throw new Error(`unknown preference ${preference}`);
  }
}

/**
 * What can answer right now, without calling a model.
 * onDeviceStatus is Chrome's LanguageModel.availability(): only 'available' counts as ready.
 */
export function availabilityOf({ online, onDeviceStatus, cloudConsent, error = null }) {
  const onDeviceReady = onDeviceStatus === 'available';
  const canUseCloud = error === null && online && cloudConsent;
  const canUseDevice = error === null && onDeviceReady;
  return { online, onDeviceStatus, onDeviceReady, cloudConsent, error, canUseCloud, canUseDevice, anyRoute: canUseCloud || canUseDevice };
}

/** Typed failure from a model call; `code` drives the limited-mode reason. */
export class InferenceError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}
