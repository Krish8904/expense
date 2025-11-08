/**
 * Expense Tracker
 * - Add income/expense transactions
 * - Edit / Delete
 * - Filter by category
 * - Totals & Net calculation
 * - Pie chart for expense distribution
 * - Persistence via localStorage
 */

/* ---------- Selectors ---------- */
const txnForm = document.getElementById("txnForm");
const dateEl = document.getElementById("date");
const typeEl = document.getElementById("type");
const descEl = document.getElementById("description");
const categoryEl = document.getElementById("category");
const amountEl = document.getElementById("amount");
const saveBtn = document.getElementById("saveBtn");
const resetBtn = document.getElementById("resetBtn");
const errorEl = document.getElementById("error");

const totalIncomeEl = document.getElementById("totalIncome");
const totalExpensesEl = document.getElementById("totalExpenses");
const netIncomeEl = document.getElementById("netIncome");

const txnList = document.getElementById("txnList");
const filterCategory = document.getElementById("filterCategory");
const exportBtn = document.getElementById("exportBtn");
const importInput = document.getElementById("importInput");

const pieCtx = document.getElementById("pieChart").getContext("2d");
let pieChart = null;

/* ---------- State ---------- */
let transactions = JSON.parse(localStorage.getItem("transactions")) || [];
let editId = null;

/* ---------- Helpers ---------- */
const fmt = v => "₹" + Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function saveToStorage() {
  localStorage.setItem("transactions", JSON.stringify(transactions));
}

/* ---------- Validation ---------- */
function validate(date, desc, category, amount) {
  if (!date) return "Please choose a date.";
  if (!desc || desc.trim().length === 0) return "Please enter a description.";
  if (!category) return "Please select a category.";
  if (amount === "" || isNaN(amount)) return "Please enter a valid amount.";
  if (Number(amount) <= 0) return "Amount must be greater than zero.";
  return null;
}

/* ---------- Add / Update ---------- */
txnForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const date = dateEl.value;
  const type = typeEl.value;
  const desc = descEl.value.trim();
  const category = categoryEl.value;
  const amount = amountEl.value;

  const err = validate(date, desc, category, amount);
  if (err) {
    errorEl.textContent = err;
    return;
  }
  errorEl.textContent = "";

  if (editId !== null) {
    // update existing
    transactions = transactions.map(t => t.id === editId ? { ...t, date, type, desc, category, amount: Number(amount) } : t);
    editId = null;
    saveBtn.textContent = "Add";
  } else {
    // add new
    const txn = { id: Date.now(), date, type, desc, category, amount: Number(amount) };
    transactions.push(txn);
  }

  txnForm.reset();
  saveToStorage();
  refreshUI();
});

/* ---------- Reset form ---------- */
resetBtn.addEventListener("click", () => {
  txnForm.reset();
  editId = null;
  saveBtn.textContent = "Add";
  errorEl.textContent = "";
});

/* ---------- Render List ---------- */
function renderList() {
  const filter = filterCategory.value || "all";
  txnList.innerHTML = "";

  const filtered = transactions
    .filter(t => filter === "all" ? true : t.category === filter)
    .sort((a,b) => new Date(b.date) - new Date(a.date)); // newest first

  if (filtered.length === 0) {
    txnList.innerHTML = `<p style="color:var(--muted)">No transactions found.</p>`;
    return;
  }

  filtered.forEach(t => {
    const el = document.createElement("div");
    el.className = "txn";

    // left
    const left = document.createElement("div");
    left.className = "left";

    const badge = document.createElement("div");
    badge.className = "badge " + categoryClass(t.category);
    badge.textContent = t.category;

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.innerHTML = `<div class="desc">${t.desc}</div>
                      <div>${new Date(t.date).toLocaleDateString()} • ${t.type}</div>`;

    left.appendChild(badge);
    left.appendChild(meta);

    // right
    const right = document.createElement("div");
    right.className = "right";

    const amt = document.createElement("div");
    amt.className = "amount";
    amt.textContent = (t.type === "expense" ? "-" : "+") + fmt(Math.abs(t.amount));

    const actions = document.createElement("div");
    actions.className = "actions";

    const editBtn = document.createElement("button");
    editBtn.className = "small-btn";
    editBtn.textContent = "Edit";
    editBtn.onclick = () => beginEdit(t.id);

    const delBtn = document.createElement("button");
    delBtn.className = "small-btn";
    delBtn.textContent = "Delete";
    delBtn.onclick = () => removeTransaction(t.id);

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    right.appendChild(amt);
    right.appendChild(actions);

    el.appendChild(left);
    el.appendChild(right);
    txnList.appendChild(el);
  });
}

/* ---------- Edit / Delete ---------- */
function beginEdit(id) {
  const t = transactions.find(x => x.id === id);
  if (!t) return;
  dateEl.value = t.date;
  typeEl.value = t.type;
  descEl.value = t.desc;
  categoryEl.value = t.category;
  amountEl.value = t.amount;
  editId = id;
  saveBtn.textContent = "Update";
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function removeTransaction(id) {
  if (!confirm("Delete this transaction?")) return;
  transactions = transactions.filter(t => t.id !== id);
  saveToStorage();
  refreshUI();
}

/* ---------- Summary & Chart ---------- */
function renderSummary() {
  const income = transactions.filter(t => t.type === "income").reduce((s,x) => s + x.amount, 0);
  const expenses = transactions.filter(t => t.type === "expense").reduce((s,x) => s + x.amount, 0);
  const net = income - expenses;

  totalIncomeEl.textContent = fmt(income);
  totalExpensesEl.textContent = fmt(expenses);
  netIncomeEl.textContent = fmt(net);
}

function renderChart() {
  const expensesOnly = transactions.filter(t => t.type === "expense");
  const map = {};
  expensesOnly.forEach(e => { map[e.category] = (map[e.category] || 0) + Math.abs(e.amount); });

  const labels = Object.keys(map);
  const data = labels.map(l => map[l]);

  if (pieChart) pieChart.destroy();

  pieChart = new Chart(pieCtx, {
    type: 'pie',
    data: {
      labels,
      datasets: [{
        data,
        backgroundColor: generateColors(labels.length)
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom' } }
    }
  });
}

/* ---------- Filter population ---------- */
function populateFilter() {
  const set = new Set(["all"]);
  transactions.forEach(t => set.add(t.category || "Other"));
  filterCategory.innerHTML = "";
  Array.from(set).forEach(opt => {
    const o = document.createElement("option");
    o.value = opt === "all" ? "all" : opt;
    o.textContent = opt;
    filterCategory.appendChild(o);
  });
}

/* ---------- Utility ---------- */
function categoryClass(cat) {
  if (!cat) return "cat-Other";
  return "cat-" + cat.replace(/\s+/g, "");
}

function generateColors(n) {
  const base = ["#ef4444","#f97316","#6366f1","#0ea5a4","#f59e0b","#a78bfa","#fb7185","#06b6d4","#10b981","#84cc16","#94a3b8"];
  return Array.from({length:n}, (_,i)=>base[i % base.length]);
}

/* ---------- Export / Import ---------- */
exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(transactions, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "transactions.json";
  a.click();
  URL.revokeObjectURL(url);
});

importInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const imported = JSON.parse(ev.target.result);
      if (!Array.isArray(imported)) throw new Error("Invalid JSON");
      if (!confirm("This will append imported transactions to your existing data. Continue?")) return;
      imported.forEach(it => {
        // ensure ID present and numeric
        it.id = it.id || Date.now() + Math.random();
        transactions.push(it);
      });
      saveToStorage();
      refreshUI();
      importInput.value = "";
    } catch (err) {
      alert("Import failed: " + err.message);
    }
  };
  reader.readAsText(file);
});

/* ---------- Refresh UI ---------- */
function refreshUI() {
  populateFilter();
  renderList();
  renderSummary();
  renderChart();
}

/* ---------- Init ---------- */
refreshUI();

/* ---------- Filter change ---------- */
filterCategory.addEventListener("change", renderList);
