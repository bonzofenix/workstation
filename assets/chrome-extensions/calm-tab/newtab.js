const $ = (id) => document.getElementById(id);
const store = chrome.storage.local;
const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD

const QUOTES = [
  "Simplicity is prerequisite for reliability. — Edsger Dijkstra",
  "The secret of getting ahead is getting started. — Mark Twain",
  "Make it work, make it right, make it fast. — Kent Beck",
  "Well done is better than well said. — Benjamin Franklin",
  "What we fear doing most is usually what we most need to do. — Tim Ferriss",
  "Small daily improvements are the key to staggering long-term results.",
  "Focus is saying no to the hundred other good ideas. — Steve Jobs",
  "You do not rise to the level of your goals. You fall to the level of your systems. — James Clear",
  "Done is better than perfect.",
  "Slow is smooth, smooth is fast.",
  "Deep work is the superpower of the 21st century. — Cal Newport",
  "One thing at a time.",
];

function tick() {
  const d = new Date();
  const h = d.getHours();
  $("clock").textContent = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  $("hello").textContent = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  document.body.className = h < 6 ? "night" : h < 9 ? "dawn" : h < 17 ? "day" : h < 21 ? "evening" : "night";
}

function dayIndex() {
  const d = new Date();
  return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
}

async function initName() {
  const { name } = await store.get("name");
  if (name) $("name").textContent = name;
  $("name").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
  $("name").addEventListener("blur", (e) => {
    const v = e.target.textContent.trim().slice(0, 40) || "friend";
    e.target.textContent = v;
    store.set({ name: v });
  });
}

async function initFocus() {
  const render = async () => {
    const { focus } = await store.get("focus");
    const active = focus && focus.date === today() ? focus : null;
    $("focusInput").hidden = !!active;
    document.querySelector("#focus label").hidden = !!active;
    $("focusDone").hidden = !active;
    if (active) {
      $("focusText").textContent = active.text;
      $("focusCheck").checked = !!active.done;
      $("focusDone").classList.toggle("checked", !!active.done);
    } else {
      $("focusInput").value = "";
    }
  };
  $("focusInput").addEventListener("keydown", async (e) => {
    if (e.key === "Enter" && e.target.value.trim()) {
      await store.set({ focus: { date: today(), text: e.target.value.trim(), done: false } });
      render();
    }
  });
  $("focusCheck").addEventListener("change", async (e) => {
    const { focus } = await store.get("focus");
    await store.set({ focus: { ...focus, done: e.target.checked } });
    render();
  });
  $("focusClear").addEventListener("click", async () => { await store.remove("focus"); render(); });
  render();
}

async function initTodo() {
  const get = async () => (await store.get("todos")).todos || [];
  const save = (todos) => store.set({ todos });
  const render = async () => {
    const todos = await get();
    const list = $("todoList");
    list.replaceChildren();
    todos.forEach((t, i) => {
      const li = document.createElement("li");
      li.classList.toggle("done", t.done);
      const cb = document.createElement("input");
      cb.type = "checkbox"; cb.checked = t.done;
      cb.onchange = async () => { todos[i].done = cb.checked; await save(todos); render(); };
      const span = document.createElement("span");
      span.textContent = t.text;
      const del = document.createElement("button");
      del.className = "del"; del.textContent = "×"; del.title = "Delete";
      del.onclick = async () => { todos.splice(i, 1); await save(todos); render(); };
      li.append(cb, span, del);
      list.appendChild(li);
    });
    const open = todos.filter((t) => !t.done).length;
    $("todoCount").textContent = open ? `(${open})` : "";
  };
  $("todoToggle").onclick = async () => {
    const panel = $("todoPanel");
    panel.hidden = !panel.hidden;
    await store.set({ todoOpen: !panel.hidden });
    if (!panel.hidden) $("todoInput").focus();
  };
  $("todoInput").addEventListener("keydown", async (e) => {
    if (e.key === "Enter" && e.target.value.trim()) {
      const todos = await get();
      todos.push({ text: e.target.value.trim(), done: false });
      e.target.value = "";
      await save(todos);
      render();
    }
  });
  if ((await store.get("todoOpen")).todoOpen) $("todoPanel").hidden = false;
  render();
}

tick();
setInterval(tick, 1000);
$("quote").textContent = QUOTES[dayIndex() % QUOTES.length];
initName();
initFocus();
initTodo();
