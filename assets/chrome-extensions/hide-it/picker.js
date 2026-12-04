// Element picker: hover to highlight, click to hide, Esc to cancel.
(() => {
  if (window.__hideItPicker) return;
  window.__hideItPicker = true;

  const key = "h:" + location.hostname;
  const box = document.createElement("div");
  const tip = document.createElement("div");
  Object.assign(box.style, {
    position: "fixed", zIndex: 2147483646, pointerEvents: "none",
    background: "rgba(220,38,38,.18)", outline: "2px solid #dc2626", borderRadius: "3px",
  });
  Object.assign(tip.style, {
    position: "fixed", zIndex: 2147483647, left: "50%", top: "12px", transform: "translateX(-50%)",
    background: "#111", color: "#fff", font: "13px system-ui", padding: "8px 12px", borderRadius: "8px",
    boxShadow: "0 4px 16px rgba(0,0,0,.3)", pointerEvents: "none",
  });
  tip.textContent = "Click an element to hide it · ↑ / ↓ to select parent/child · Esc to cancel";
  document.documentElement.append(box, tip);

  let target = null;
  const trail = [];

  function highlight(el) {
    target = el;
    const r = el.getBoundingClientRect();
    Object.assign(box.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
  }

  // Classes that look auto-generated (hashes, long digits) change between visits; skip them.
  const stable = (c) => c && !/\d{3,}|^[a-z0-9_-]{12,}$|^css-|^sc-|__[a-zA-Z0-9]{5,}$/i.test(c) && !c.includes(":");

  function segment(el) {
    if (el.id && !/\d{3,}/.test(el.id) && document.querySelectorAll("#" + CSS.escape(el.id)).length === 1) {
      return "#" + CSS.escape(el.id);
    }
    let s = el.tagName.toLowerCase();
    const classes = [...el.classList].filter(stable).slice(0, 3);
    if (classes.length) s += classes.map((c) => "." + CSS.escape(c)).join("");
    const p = el.parentElement;
    if (p) {
      const same = [...p.children].filter((c) => c.tagName === el.tagName);
      if (same.length > 1 && !classes.length) s += `:nth-of-type(${same.indexOf(el) + 1})`;
    }
    return s;
  }

  function selectorFor(el) {
    const parts = [];
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const seg = segment(n);
      parts.unshift(seg);
      const sel = parts.join(" > ");
      try { if (document.querySelectorAll(sel).length === 1) return sel; } catch {}
      if (seg.startsWith("#")) break;
    }
    return parts.join(" > ");
  }

  function cleanup() {
    box.remove(); tip.remove();
    document.removeEventListener("mousemove", onMove, true);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKey, true);
    window.__hideItPicker = false;
  }

  function toast(text) {
    const t = document.createElement("div");
    Object.assign(t.style, { position: "fixed", zIndex: 2147483647, right: "16px", bottom: "16px", background: "#111",
      color: "#fff", font: "13px system-ui", padding: "10px 14px", borderRadius: "8px" });
    t.textContent = text;
    document.documentElement.appendChild(t);
    setTimeout(() => t.remove(), 2500);
  }

  function onMove(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el !== box && el !== tip) { trail.length = 0; highlight(el); }
  }

  async function onClick(e) {
    e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
    if (!target) return;
    const sel = selectorFor(target);
    target.style.setProperty("display", "none", "important");
    cleanup();
    const cur = (await chrome.storage.sync.get(key))[key] || [];
    if (!cur.includes(sel)) await chrome.storage.sync.set({ [key]: [...cur, sel] });
    toast("Hidden. Undo it from the Hide It toolbar button.");
  }

  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); cleanup(); }
    if (e.key === "ArrowUp" && target?.parentElement && target.parentElement !== document.documentElement) {
      e.preventDefault(); trail.push(target); highlight(target.parentElement);
    }
    if (e.key === "ArrowDown" && trail.length) { e.preventDefault(); highlight(trail.pop()); }
  }

  document.addEventListener("mousemove", onMove, true);
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey, true);
})();
