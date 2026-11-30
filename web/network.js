// Is the internet reachable right now? Pure JS, no Firebase import (testable in Node).
//
// navigator.onLine alone is not enough: Chrome on Linux keeps it true while ANY interface is up (for example Docker's
// docker0), even with Wi-Fi off. So `false` is trusted at once, and `true` is confirmed with one small request to the
// host the Firebase SDK is loaded from. The request carries no question, no cookies and no referrer.

export const PING_URL = 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
export const PING_TIMEOUT_MS = 2000;

export async function checkOnline({
  nav = globalThis.navigator,
  fetchFn = (...args) => globalThis.fetch(...args),
  timeoutMs = PING_TIMEOUT_MS,
} = {}) {
  if (!nav.onLine) return false;
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    await fetchFn(PING_URL, {
      method: 'HEAD', mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      signal: abort.signal,
    });
    return nav.onLine; // it may have dropped while we waited
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
