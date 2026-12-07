const CATEGORIES = ["Food","Transport","Shopping","Bills","Health","Education","Entertainment","Other"];
const KEY = "expense-tracker-v1";
const $ = id => document.getElementById(id);
const inr = n => "₹" + Number(n).toLocaleString("en-IN", {maximumFractionDigits: 0});

let state = load();
let view = new Date(); view.setDate(1);
let catChart = null, dayChart = null;

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.expenses)) return { expenses: s.expenses, budget: Number(s.budget) || 0 };
  } catch (e) {}
  return { expenses: [], budget: 0 };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { alert("Could not save data in this browser."); }
}
const ym = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
const todayStr = () => { const d = new Date(); return ym(d) + "-" + String(d.getDate()).padStart(2, "0"); };
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function render() {
  const key = ym(view);
  const prev = new Date(view.getFullYear(), view.getMonth() - 1, 1);
  const list = state.expenses.filter(e => e.date.startsWith(key))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const total = list.reduce((s, e) => s + e.amount, 0);
  const prevTotal = state.expenses.filter(e => e.date.startsWith(ym(prev))).reduce((s, e) => s + e.amount, 0);

  $("monthLabel").textContent = view.toLocaleString("en-US", { month: "long", year: "numeric" });
  $("total").textContent = inr(total);
  $("budget").value = state.budget || 0;

  const byCat = {}, byDay = {};
  list.forEach(e => { byCat[e.category] = (byCat[e.category] || 0) + e.amount; byDay[e.date] = (byDay[e.date] || 0) + e.amount; });

  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const now = new Date(), thisMonth = ym(now) === key;
  const daysElapsed = thisMonth ? now.getDate() : (view < new Date(now.getFullYear(), now.getMonth(), 1) ? daysInMonth : 1);
  const dailyAvg = total / daysElapsed;

  // insights
  const ins = [];
  if (list.length) {
    const top = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a])[0];
    ins.push(`Your biggest category is ${top} (${inr(byCat[top])}, ${Math.round(byCat[top] / total * 100)}% of spending).`);
    const big = list.reduce((m, e) => e.amount > m.amount ? e : m);
    ins.push(`Largest single expense: ${inr(big.amount)} on ${big.category}${big.note ? " (" + big.note + ")" : ""}.`);
    ins.push(`You spend about ${inr(dailyAvg)} per day this month.`);
    if (prevTotal > 0) {
      const ch = Math.round((total - prevTotal) / prevTotal * 1000) / 10;
      ins.push(`You spent ${Math.abs(ch)}% ${ch > 0 ? "more" : "less"} than last month.`);
    }
    if (state.budget > 0) {
      const used = total / state.budget * 100;
      if (used >= 100) ins.push(`⚠ You have crossed your budget of ${inr(state.budget)}.`);
      else if (used >= 80) ins.push(`⚠ ${Math.round(used)}% of your budget is used. Slow down!`);
      else ins.push(`${Math.round(used)}% of your ${inr(state.budget)} budget used.`);
      if (thisMonth && dailyAvg * daysInMonth > state.budget)
        ins.push(`At this pace you'll spend about ${inr(dailyAvg * daysInMonth)} this month, above your budget.`);
    }
  } else ins.push("No expenses yet this month. Add your first one above.");
  $("insights").innerHTML = ins.map(i => `<li>${esc(i)}</li>`).join("");

  // budget bar
  $("barWrap").hidden = !(state.budget > 0);
  $("barFill").style.width = Math.min(total / (state.budget || 1) * 100, 100) + "%";
  $("barFill").className = total > state.budget ? "over" : "";

  // table
  $("empty").hidden = list.length > 0;
  $("table").innerHTML = list.length ? "<tr><th>Date</th><th>Category</th><th>Note</th><th class='r'>Amount</th><th></th></tr>" +
    list.map(e => `<tr><td>${esc(e.date)}</td><td>${esc(e.category)}</td><td>${esc(e.note)}</td>
      <td class="r">₹${e.amount.toLocaleString("en-IN", {minimumFractionDigits: 2})}</td>
      <td><button class="del" data-id="${e.id}" title="Delete">✕</button></td></tr>`).join("") : "";

  // charts
  if (window.Chart) {
    const dayLabels = [], dayVals = [];
    for (let d = 1; d <= daysInMonth; d++) { const k = key + "-" + String(d).padStart(2, "0"); dayLabels.push(String(d).padStart(2, "0")); dayVals.push(byDay[k] || 0); }
    if (catChart) catChart.destroy();
    if (dayChart) dayChart.destroy();
    catChart = new Chart($("catChart"), { type: "doughnut",
      data: { labels: Object.keys(byCat), datasets: [{ data: Object.values(byCat),
        backgroundColor: ["#6366f1","#f59e0b","#ec4899","#10b981","#ef4444","#3b82f6","#8b5cf6","#94a3b8"] }] },
      options: { maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } } });
    dayChart = new Chart($("dayChart"), { type: "bar",
      data: { labels: dayLabels, datasets: [{ label: "₹ per day", data: dayVals, backgroundColor: "#6366f1" }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } } } });
  }
}

function download(name, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}

// events
$("category").innerHTML = CATEGORIES.map(c => `<option>${c}</option>`).join("");
$("date").value = todayStr();
$("prev").onclick = () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); render(); };
$("next").onclick = () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); render(); };
$("setBudget").onclick = () => { state.budget = Math.max(0, Number($("budget").value) || 0); save(); render(); };
$("addForm").onsubmit = e => {
  e.preventDefault();
  const amount = Math.round(Number($("amount").value) * 100) / 100;
  const date = $("date").value;
  if (!(amount > 0) || !date) return;
  state.expenses.push({ id: Date.now(), amount, category: $("category").value, note: $("note").value.trim().slice(0, 100), date });
  save();
  view = new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, 1);
  $("amount").value = ""; $("note").value = "";
  render();
};
$("table").onclick = e => {
  const id = e.target.dataset && e.target.dataset.id;
  if (id && confirm("Delete this expense?")) { state.expenses = state.expenses.filter(x => String(x.id) !== id); save(); render(); }
};
$("exportCsv").onclick = () => {
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const rows = [["date","category","amount","note"]].concat(state.expenses.slice().sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.date, e.category, e.amount, e.note]));
  download("expenses.csv", rows.map(r => r.map(q).join(",")).join("\n"), "text/csv");
};
$("backup").onclick = () => download("expense-backup.json", JSON.stringify(state), "application/json");
$("restore").onchange = ev => {
  const f = ev.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const s = JSON.parse(r.result);
      if (!Array.isArray(s.expenses)) throw 0;
      state = { expenses: s.expenses.filter(x => x && x.date && x.amount > 0), budget: Number(s.budget) || 0 };
      save(); render();
    } catch (e) { alert("That file is not a valid backup."); }
  };
  r.readAsText(f); ev.target.value = "";
};
render();
