// Clipboard Guard service worker.
// The token map (e.g. [PERSON_1] -> real name) lives in chrome.storage.session:
// held in memory only, never written to disk, wiped when the browser closes.
// Content scripts need explicit access to session storage.
function allowSessionAccess() {
  chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_AND_UNTRUSTED_CONTEXTS' });
}
chrome.runtime.onInstalled.addListener(allowSessionAccess);
chrome.runtime.onStartup.addListener(allowSessionAccess);
allowSessionAccess();
