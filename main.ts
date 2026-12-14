// HabitGrid: daily habit tracking with streaks and a yearly heatmap.
// State lives in localStorage; export/import moves it between devices.

type Habit = {
  id: string;
  name: string;
  color: string;
  created: string; // YYYY-MM-DD
  done: string[]; // sorted YYYY-MM-DD dates
};

const KEY = "habitgrid:v1";
const COLORS = ["#40c463", "#58a6ff", "#f778ba", "#f0883e", "#a371f7", "#e3b341"];
const DAY = 86_400_000;
const WEEKS = 53;

// ---------- Dates (local time, not UTC) ----------
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};

// ---------- Storage ----------
function load(): Habit[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Habit[];
  } catch {
    /* storage unavailable or corrupt: fall back to sample data */
  }
  return sample();
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(habits));
  } catch {
    /* private mode: keep working in memory */
  }
}

// First visit: a couple of habits with plausible history so the heatmap is not empty.
function sample(): Habit[] {
  const t = today();
  const make = (name: string, color: string, rate: number, days: number): Habit => {
    const done: string[] = [];
    for (let i = days; i >= 1; i--) if (Math.random() < rate) done.push(keyOf(addDays(t, -i)));
    return { id: crypto.randomUUID(), name, color, created: keyOf(addDays(t, -days)), done };
  };
  return [make("Code for 1 hour", COLORS[0], 0.72, 300), make("Walk 6,000 steps", COLORS[1], 0.55, 180), make("Read 20 pages", COLORS[2], 0.4, 90)];
}

let habits: Habit[] = load();
let color = COLORS[0];

// ---------- Stats ----------
function streaks(h: Habit) {
  const set = new Set(h.done);
  let current = 0;
  let d = today();
  if (!set.has(keyOf(d))) d = addDays(d, -1); // today not done yet: streak can still be alive
  while (set.has(keyOf(d))) {
    current++;
    d = addDays(d, -1);
  }
  let best = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of [...h.done].sort()) {
    const cur = fromKey(k);
    run = prev && Math.round((cur.getTime() - prev.getTime()) / DAY) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = cur;
  }
  return { current, best };
}

function rate(h: Habit, days: number) {
  const set = new Set(h.done);
  const start = fromKey(h.created);
  let total = 0;
  let hit = 0;
  for (let i = 0; i < days; i++) {
    const d = addDays(today(), -i);
    if (d < start) break;
    total++;
    if (set.has(keyOf(d))) hit++;
  }
  return total ? Math.round((hit / total) * 100) : 0;
}

// ---------- Rendering ----------
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function heatmap(h: Habit): string {
  const set = new Set(h.done);
  const t = today();
  // Start on the Sunday 52 weeks back so columns line up as weeks.
  const start = addDays(t, -(WEEKS - 1) * 7 - t.getDay());
  const months: string[] = [];
  let cells = "";
  let lastMonth = -1;
  for (let w = 0; w < WEEKS; w++) {
    const weekStart = addDays(start, w * 7);
    if (weekStart.getMonth() !== lastMonth && weekStart.getDate() <= 7) {
      months.push(`<span style="grid-column:${w + 1}">${weekStart.toLocaleString(undefined, { month: "short" })}</span>`);
      lastMonth = weekStart.getMonth();
    }
    for (let d = 0; d < 7; d++) {
      const day = addDays(weekStart, d);
      const k = keyOf(day);
      const future = day > t;
      const on = set.has(k);
      cells += `<button class="cell${on ? " on" : ""}${future ? " future" : ""}" style="grid-column:${w + 1};grid-row:${d + 1}" data-day="${k}" ${future ? "disabled" : ""} title="${day.toDateString()}${on ? " · done" : ""}" aria-label="${day.toDateString()} ${on ? "done" : "not done"}"></button>`;
    }
  }
  return `<div class="heat" style="--c:${h.color}"><div class="months">${months.join("")}</div><div class="grid">${cells}</div></div>`;
}

function week(h: Habit): string {
  const set = new Set(h.done);
  let out = "";
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today(), -i);
    const k = keyOf(d);
    const on = set.has(k);
    out += `<button class="day${on ? " on" : ""}${i === 0 ? " today" : ""}" data-day="${k}" aria-pressed="${on}" title="${d.toDateString()}">
      <span class="dn">${d.toLocaleString(undefined, { weekday: "short" })}</span><span class="dd">${d.getDate()}</span></button>`;
  }
  return `<div class="week" style="--c:${h.color}">${out}</div>`;
}

function render() {
  const list = document.getElementById("list")!;
  const t = keyOf(today());
  const doneToday = habits.filter((h) => h.done.includes(t)).length;
  const bestNow = Math.max(0, ...habits.map((h) => streaks(h).current));
  const avg = habits.length ? Math.round(habits.reduce((s, h) => s + rate(h, 30), 0) / habits.length) : 0;
  document.getElementById("stats")!.innerHTML = `
    <div class="stat"><span class="v">${doneToday}/${habits.length}</span><span class="l">done today</span></div>
    <div class="stat"><span class="v">${bestNow}</span><span class="l">longest active streak</span></div>
    <div class="stat"><span class="v">${avg}%</span><span class="l">30-day completion</span></div>`;

  if (!habits.length) {
    list.innerHTML = `<div class="empty">No habits yet. Add your first one above.</div>`;
    return;
  }
  list.innerHTML = habits
    .map((h) => {
      const s = streaks(h);
      return `<article class="card" data-id="${h.id}" style="--c:${h.color}">
        <div class="card-head">
          <div class="title"><span class="dot"></span><h2 contenteditable="true" spellcheck="false" data-rename>${esc(h.name)}</h2></div>
          <div class="meta">
            <span title="Current streak"><b>${s.current}</b> day streak</span>
            <span title="Best streak">best <b>${s.best}</b></span>
            <span title="Last 30 days"><b>${rate(h, 30)}%</b> 30d</span>
            <button class="icon" data-delete title="Delete habit" aria-label="Delete ${esc(h.name)}">✕</button>
          </div>
        </div>
        ${week(h)}
        ${heatmap(h)}
      </article>`;
    })
    .join("");
}

function toggle(id: string, day: string) {
  const h = habits.find((x) => x.id === id);
  if (!h) return;
  const i = h.done.indexOf(day);
  if (i >= 0) h.done.splice(i, 1);
  else {
    h.done.push(day);
    h.done.sort();
    if (day < h.created) h.created = day;
  }
  save();
  render();
}

// ---------- Events ----------
document.getElementById("today")!.textContent = today().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

const sw = document.getElementById("swatches")!;
sw.innerHTML = COLORS.map((c, i) => `<button type="button" class="sw${i === 0 ? " sel" : ""}" style="--c:${c}" data-color="${c}" role="radio" aria-checked="${i === 0}" aria-label="Colour ${i + 1}"></button>`).join("");
sw.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("[data-color]");
  if (!b) return;
  color = b.dataset.color!;
  sw.querySelectorAll(".sw").forEach((x) => {
    x.classList.toggle("sel", x === b);
    x.setAttribute("aria-checked", String(x === b));
  });
});

document.getElementById("add")!.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("name") as HTMLInputElement;
  const name = input.value.trim();
  if (!name) return;
  habits.push({ id: crypto.randomUUID(), name, color, created: keyOf(today()), done: [] });
  input.value = "";
  save();
  render();
});

const list = document.getElementById("list")!;
list.addEventListener("click", (e) => {
  const el = e.target as HTMLElement;
  const card = el.closest<HTMLElement>(".card");
  if (!card) return;
  const dayBtn = el.closest<HTMLElement>("[data-day]");
  if (dayBtn) return toggle(card.dataset.id!, dayBtn.dataset.day!);
  if (el.closest("[data-delete]")) {
    const h = habits.find((x) => x.id === card.dataset.id);
    if (h && window.confirm(`Delete "${h.name}" and its history?`)) {
      habits = habits.filter((x) => x !== h);
      save();
      render();
    }
  }
});
list.addEventListener("keydown", (e) => {
  const el = e.target as HTMLElement;
  if (el.matches("[data-rename]") && e.key === "Enter") {
    e.preventDefault();
    el.blur();
  }
});
list.addEventListener("focusout", (e) => {
  const el = e.target as HTMLElement;
  if (!el.matches("[data-rename]")) return;
  const h = habits.find((x) => x.id === el.closest<HTMLElement>(".card")!.dataset.id);
  const name = (el.textContent ?? "").trim().slice(0, 40);
  if (h && name && name !== h.name) {
    h.name = name;
    save();
  } else if (h && !name) {
    el.textContent = h.name; // empty title: restore the old name
  }
});

document.getElementById("export")!.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ app: "habitgrid", version: 1, habits }, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `habitgrid-${keyOf(today())}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});

document.getElementById("import")!.addEventListener("change", async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    const arr = Array.isArray(data) ? data : data.habits;
    if (!Array.isArray(arr) || !arr.every((h) => typeof h.name === "string" && Array.isArray(h.done))) throw new Error();
    habits = arr.map((h: Habit) => ({
      id: h.id || crypto.randomUUID(),
      name: String(h.name).slice(0, 40),
      color: COLORS.includes(h.color) ? h.color : COLORS[0],
      created: /^\d{4}-\d{2}-\d{2}$/.test(h.created) ? h.created : keyOf(today()),
      done: h.done.filter((d: unknown) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort(),
    }));
    save();
    render();
  } catch {
    window.alert("That file is not a HabitGrid export.");
  }
  (e.target as HTMLInputElement).value = "";
});

// Re-render after midnight so "today" moves on.
let lastDay = keyOf(today());
setInterval(() => {
  if (keyOf(today()) !== lastDay) {
    lastDay = keyOf(today());
    render();
  }
}, 60_000);

save();
render();
