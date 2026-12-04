// Keeps one dynamic content script registered, matching only the sites that
// (a) have hide rules and (b) the user granted access to. Nothing else runs anywhere.
const SCRIPT_ID = "hide-it-apply";
const KEY_PREFIX = "h:";

async function sync() {
  const all = await chrome.storage.sync.get(null);
  const hosts = Object.keys(all)
    .filter((k) => k.startsWith(KEY_PREFIX) && Array.isArray(all[k]) && all[k].length)
    .map((k) => k.slice(KEY_PREFIX.length));

  const matches = [];
  for (const host of hosts) {
    const pattern = `*://${host}/*`;
    if (await chrome.permissions.contains({ origins: [pattern] })) matches.push(pattern);
  }

  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
  if (matches.length) {
    await chrome.scripting.registerContentScripts([
      { id: SCRIPT_ID, js: ["apply.js"], matches, runAt: "document_start", allFrames: false, persistAcrossSessions: true },
    ]);
  }
}

chrome.runtime.onInstalled.addListener(sync);
chrome.runtime.onStartup.addListener(sync);
chrome.storage.onChanged.addListener((_c, area) => area === "sync" && sync());
chrome.permissions.onAdded.addListener(sync);
chrome.permissions.onRemoved.addListener(sync);
chrome.runtime.onMessage.addListener((msg, _s, reply) => {
  if (msg?.type === "resync") sync().then(() => reply(true));
  return true;
});
