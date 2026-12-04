const $ = (id) => document.getElementById(id);

(async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let url;
  try { url = new URL(tab.url); } catch {}
  if (!url || !/^https?:$/.test(url.protocol)) {
    $("host").textContent = "Hide It only works on normal web pages.";
    $("pick").disabled = true;
    $("empty").hidden = true;
    return;
  }

  const host = url.hostname;
  const key = "h:" + host;
  const origin = `*://${host}/*`;
  $("host").textContent = host;

  async function render() {
    const rules = (await chrome.storage.sync.get(key))[key] || [];
    const list = $("rules");
    list.replaceChildren();
    for (const sel of rules) {
      const li = document.createElement("li");
      const code = document.createElement("code");
      code.textContent = sel; code.title = sel;
      const btn = document.createElement("button");
      btn.textContent = "Show";
      btn.onclick = async () => {
        await chrome.storage.sync.set({ [key]: rules.filter((s) => s !== sel) });
        chrome.tabs.reload(tab.id);
        render();
      };
      li.append(code, btn);
      list.appendChild(li);
    }
    $("empty").hidden = rules.length > 0;
    $("clear").hidden = rules.length === 0;
    $("revoke").hidden = !(await chrome.permissions.contains({ origins: [origin] }));
  }

  // permissions.request must run directly inside the click (user gesture).
  $("pick").onclick = async () => {
    const granted = await chrome.permissions.request({ origins: [origin] });
    if (!granted) return;
    await chrome.runtime.sendMessage({ type: "resync" });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["picker.js"] });
    window.close();
  };

  $("clear").onclick = async () => {
    await chrome.storage.sync.remove(key);
    chrome.tabs.reload(tab.id);
    render();
  };

  $("revoke").onclick = async () => {
    await chrome.storage.sync.remove(key);
    await chrome.permissions.remove({ origins: [origin] });
    chrome.tabs.reload(tab.id);
    render();
  };

  render();
})();
