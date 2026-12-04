// Injected only on allowed sites. Applies saved selectors as a hide stylesheet.
(() => {
  const key = "h:" + location.hostname;
  const STYLE_ID = "hide-it-style";

  function render(selectors) {
    let style = document.getElementById(STYLE_ID);
    if (!selectors || !selectors.length) { style?.remove(); return; }
    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    // One rule per selector so a single bad selector can't break the rest.
    style.textContent = selectors.map((s) => `${s}{display:none!important}`).join("\n");
  }

  chrome.storage.sync.get(key).then((r) => render(r[key]));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "sync" && changes[key]) render(changes[key].newValue);
  });
})();
