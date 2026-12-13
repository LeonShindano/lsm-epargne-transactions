const STORAGE_KEY = "lsm-epargne-data-v1";
const SITE_SETTINGS_KEY = "lsm-vitrine-settings-v1";
const defaultSiteSettings = {
  headline: "Épargner aujourd'hui,\nbâtir demain.",
  intro: "Une solution simple pour suivre votre épargne, effectuer vos versements et avancer sereinement vers vos projets.",
  published: true
};

const seed = {
  balance: 125000,
  cards: [
    { id: "CARTE-001", name: "Épargne journalier", target: 30000, saved: 12500, days: 25 },
    { id: "CARTE-002", name: "Projet familial", target: 50000, saved: 30000, days: 30 },
    { id: "CARTE-003", name: "Avenir scolaire", target: 100000, saved: 82500, days: 31 }
  ],
  transactions: []
};

function loadData() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || structuredClone(seed); }
  catch { return structuredClone(seed); }
}
let data = loadData();
if (!data.cards) data = structuredClone(seed);

function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); }
function loadSiteSettings() {
  try {
    return { ...defaultSiteSettings, ...JSON.parse(localStorage.getItem(SITE_SETTINGS_KEY) || "{}") };
  } catch {
    return { ...defaultSiteSettings };
  }
}
function money(value) { return `${Number(value).toLocaleString("fr-FR")} FC`; }
function transactionNumber() { return `TXN-${Date.now().toString().slice(-8)}`; }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c])); }

function renderCards() {
  const grid = document.getElementById("cardsGrid");
  grid.innerHTML = data.cards.map(card => {
    const progress = Math.min(100, Math.round(card.saved / card.target * 100));
    return `<article class="saving-card">
      <div class="saving-card-header"><span class="avatar">${escapeHtml(card.id.slice(-3))}</span><span class="live-badge" style="color:#168654;border:0;background:#eaf8f1"><i></i>Active</span></div>
      <h3>${escapeHtml(card.name)}</h3><span class="card-id">${escapeHtml(card.id)}</span>
      <div class="amount">${money(card.saved)}</div><div class="progress"><i style="width:${progress}%"></i></div>
      <div class="card-footer"><span>${progress}% atteint</span><span>Objectif ${money(card.target)}</span></div>
    </article>`;
  }).join("");
}

function fillCardSelects() {
  const options = data.cards.map(c => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} - ${escapeHtml(c.id)}</option>`).join("");
  ["paymentCard","physicalCard","withdrawalCard"].forEach(id => {
    document.getElementById(id).innerHTML = options;
  });
}

function renderBalance() {
  document.getElementById("balanceValue").textContent = money(data.balance);
  document.getElementById("withdrawBalance").textContent = money(data.balance);
  const month = new Date().toISOString().slice(0,7);
  const deposits = data.transactions.filter(t => t.status === "Confirmé" && t.type !== "Retrait" && t.date.startsWith(month)).reduce((sum,t) => sum + t.amount,0);
  const withdrawals = data.transactions.filter(t => t.type === "Retrait" && t.status === "Confirmé" && t.date.startsWith(month)).reduce((sum,t) => sum + t.amount,0);
  document.getElementById("monthDeposits").textContent = money(deposits);
  document.getElementById("monthWithdrawals").textContent = money(withdrawals);
}

function renderHistory() {
  const rows = document.getElementById("historyRows");
  if (!data.transactions.length) {
    rows.innerHTML = `<tr><td colspan="9" style="text-align:center;color:#69758a;padding:38px">Aucune opération enregistrée</td></tr>`;
    return;
  }
  rows.innerHTML = data.transactions.slice().reverse().map(t => {
    const statusClass = ({ "Confirmé":"confirmed","En attente":"pending","Échoué":"failed","Annulé":"cancelled","Remboursé":"refunded" })[t.status];
    return `<tr>
      <td><strong>${escapeHtml(t.number)}</strong></td><td>${escapeHtml(t.dateText)}</td><td>${escapeHtml(t.client)}</td>
      <td>${escapeHtml(t.card)}</td><td><strong>${money(t.amount)}</strong></td><td>${escapeHtml(t.method)}</td>
      <td>${escapeHtml(t.operator)}</td><td><span class="status status-${statusClass}">${escapeHtml(t.status)}</span></td>
      <td>${t.status === "Confirmé" ? `<button class="receipt-button" data-receipt="${escapeHtml(t.number)}">Voir</button>` : "-"}</td>
    </tr>`;
  }).join("");
}

function renderAdmin() {
  const rows = document.getElementById("adminRows");
  const confirmedDeposits = data.transactions
    .filter(t => t.status === "Confirmé" && t.type !== "Retrait")
    .reduce((sum, t) => sum + t.amount, 0);
  document.getElementById("adminTransactionCount").textContent = data.transactions.length;
  document.getElementById("adminDepositTotal").textContent = money(confirmedDeposits);
  document.getElementById("adminPendingCount").textContent = data.transactions.filter(t => t.status === "En attente").length;
  const siteSettings = loadSiteSettings();
  document.getElementById("siteHeadline").value = siteSettings.headline;
  document.getElementById("siteIntro").value = siteSettings.intro;
  document.getElementById("sitePublication").value = siteSettings.published ? "published" : "maintenance";
  if (!data.transactions.length) {
    rows.innerHTML = `<tr><td colspan="8" style="text-align:center;color:#69758a;padding:38px">Aucune opération enregistrée</td></tr>`;
    return;
  }
  rows.innerHTML = data.transactions.slice().reverse().map(t => {
    const statusClass = ({ "Confirmé":"confirmed","En attente":"pending","Échoué":"failed","Annulé":"cancelled","Remboursé":"refunded" })[t.status];
    return `<tr>
      <td><strong>${escapeHtml(t.number)}</strong></td><td>${escapeHtml(t.dateText)}</td>
      <td>${escapeHtml(t.client)}</td><td>${escapeHtml(t.card)}</td><td><strong>${money(t.amount)}</strong></td>
      <td>${escapeHtml(t.method)}</td><td>${escapeHtml(t.operator)}</td>
      <td><span class="status status-${statusClass}">${escapeHtml(t.status)}</span></td>
    </tr>`;
  }).join("");
}

function showView(viewId) {
  document.body.classList.remove("admin-mode");
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === viewId));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.toggle("active", n.dataset.view === viewId));
  const titles = {dashboard:"Tableau de bord",payment:"Paiement en ligne",physical:"Paiement physique",withdrawal:"Demandes de retrait",history:"Historique"};
  document.getElementById("pageTitle").textContent = titles[viewId];
  document.querySelector(".sidebar").classList.remove("open");
}

function showAdmin() {
  document.body.classList.add("admin-mode");
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === "admin"));
  renderAdmin();
}

function toast(message) {
  const el = document.getElementById("toast");
  el.textContent = message; el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2600);
}

function openModal(transaction) {
  const backdrop = document.getElementById("modalBackdrop");
  document.getElementById("modalContent").innerHTML = `<div class="receipt">
    <div class="receipt-logo">LSM</div><h2>Reçu de paiement</h2>
    <div class="receipt-success">✓ Transaction confirmée</div>
    <div class="receipt-lines">
      <div><span>N° transaction</span><strong>${escapeHtml(transaction.number)}</strong></div>
      ${transaction.reference ? `<div><span>Référence externe</span><strong>${escapeHtml(transaction.reference)}</strong></div>` : ""}
      <div><span>Client</span><strong>${escapeHtml(transaction.client)}</strong></div>
      <div><span>Carte</span><strong>${escapeHtml(transaction.card)}</strong></div>
      <div><span>Montant</span><strong>${money(transaction.amount)}</strong></div>
      <div><span>Moyen</span><strong>${escapeHtml(transaction.method)}</strong></div>
      <div><span>Opérateur</span><strong>${escapeHtml(transaction.operator)}</strong></div>
      <div><span>Date</span><strong>${escapeHtml(transaction.dateText)}</strong></div>
    </div>
    <button class="primary-button" id="printReceipt">Imprimer le reçu</button>
  </div>`;
  backdrop.hidden = false;
  document.getElementById("printReceipt").onclick = () => window.print();
}

document.querySelectorAll(".nav-item").forEach(button => button.addEventListener("click", () => showView(button.dataset.view)));
document.querySelectorAll("[data-go]").forEach(button => button.addEventListener("click", () => showView(button.dataset.go)));
document.getElementById("menuButton").addEventListener("click", () => document.querySelector(".sidebar").classList.toggle("open"));
document.getElementById("adminSwitch").addEventListener("click", showAdmin);
document.getElementById("clientReturn").addEventListener("click", () => showView("dashboard"));
document.querySelectorAll("[data-return-client]").forEach(button => button.addEventListener("click", () => showView("dashboard")));
document.getElementById("siteSettingsForm").addEventListener("submit", e => {
  e.preventDefault();
  const settings = {
    headline: document.getElementById("siteHeadline").value.trim(),
    intro: document.getElementById("siteIntro").value.trim(),
    published: document.getElementById("sitePublication").value === "published"
  };
  if (!settings.headline || !settings.intro) {
    toast("Le titre et le texte de présentation sont obligatoires.");
    return;
  }
  try {
    localStorage.setItem(SITE_SETTINGS_KEY, JSON.stringify(settings));
    toast(settings.published ? "Vitrine publiée et mise à jour." : "Vitrine mise en maintenance.");
  } catch (error) {
    toast("Impossible d'enregistrer les paramètres du site dans ce navigateur.");
    console.error("Erreur d'enregistrement des paramètres vitrine :", error);
  }
});
document.getElementById("modalClose").addEventListener("click", () => document.getElementById("modalBackdrop").hidden = true);
document.getElementById("modalBackdrop").addEventListener("click", e => { if (e.target.id === "modalBackdrop") e.target.hidden = true; });

document.getElementById("paymentForm").onsubmit = function(e) {
  e.preventDefault();
  const amount = Number(document.getElementById("paymentAmount").value);
  const cardId = document.getElementById("paymentCard").value;
  const card = data.cards.find(c => c.id === cardId);
  const operator = document.querySelector("input[name='operator']:checked")?.value;
  if (!operator || amount <= 0) return;
  const now = new Date();
  const pending = {
    number: transactionNumber(), date: now.toISOString(), dateText: now.toLocaleString("fr-FR"),
    client: "Jean Mukendi", card: card.name, amount, method: "Mobile Money",
    operator, status: "En attente", type: "Versement", reference: ""
  };
  data.transactions.push(pending); saveData(); renderHistory();
  this.reset();
  toast("Demande envoyée. Vérification auprès du prestataire...");

  setTimeout(() => {
    const confirmed = data.transactions.find(t => t.number === pending.number);
    confirmed.status = "Confirmé";
    confirmed.reference = `EXT-${Math.random().toString(36).slice(2,10).toUpperCase()}`;
    confirmed.statusText = "Paiement confirmé";
    card.saved += amount;
    data.balance += amount;
    saveData(); renderAll();
    toast("Paiement confirmé. Carte et solde actualisés.");
    openModal(confirmed);
  }, 1800);
};

document.getElementById("physicalForm").addEventListener("submit", e => {
  e.preventDefault();
  const amount = Number(document.getElementById("physicalAmount").value);
  const cardId = document.getElementById("physicalCard").value;
  const card = data.cards.find(c => c.id === cardId);
  const day = document.getElementById("physicalDay").value;
  const now = new Date();
  card.saved += amount; data.balance += amount;
  const transaction = {
    number: transactionNumber(), date: now.toISOString(), dateText: now.toLocaleString("fr-FR"),
    client: document.getElementById("physicalClient").value, card: `${card.name} (${day})`, amount,
    method: "Espèces", operator: "Cabine", status: "Confirmé", type: "Versement", reference: ""
  };
  data.transactions.push(transaction); saveData(); renderAll();
  e.target.reset(); toast("Versement physique confirmé."); openModal(transaction);
});

document.querySelectorAll("input[name='destination']").forEach(input => input.addEventListener("change", () => {
  document.getElementById("withdrawNetworkWrap").hidden = input.value !== "Mobile Money";
}));

document.getElementById("withdrawalForm").addEventListener("submit", e => {
  e.preventDefault();
  const amount = Number(document.getElementById("withdrawalAmount").value);
  const cardId = document.getElementById("withdrawalCard").value;
  const card = data.cards.find(c => c.id === cardId);
  if (amount > card.saved) { toast("Solde insuffisant sur cette carte."); return; }
  const destination = document.querySelector("input[name='destination']:checked").value;
  const operator = destination === "Mobile Money" ? document.getElementById("withdrawNetwork").value : "Cabine";
  const now = new Date();
  const transaction = {
    number: transactionNumber(), date: now.toISOString(), dateText: now.toLocaleString("fr-FR"),
    client: "Jean Mukendi", card: card.name, amount, method: destination,
    operator, status: "En attente", type: "Retrait", reference: ""
  };
  data.transactions.push(transaction); saveData(); renderHistory();
  e.target.reset(); toast("Demande de retrait enregistrée.");
  setTimeout(() => showView("history"), 300);
});

document.getElementById("historyRows").addEventListener("click", e => {
  const button = e.target.closest("[data-receipt]");
  if (!button) return;
  openModal(data.transactions.find(t => t.number === button.dataset.receipt));
});

document.getElementById("exportButton").addEventListener("click", () => {
  if (!data.transactions.length) { toast("Aucune opération à exporter."); return; }
  const headers = ["N° transaction","Date","Client","Carte","Montant","Moyen","Opérateur","Statut","Référence"];
  const rows = data.transactions.map(t => [t.number,t.dateText,t.client,t.card,t.amount,t.method,t.operator,t.status,t.reference || ""]);
  const csv = [headers,...rows].map(row => row.map(v => `"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));
  const link = document.createElement("a"); link.href=url; link.download="historique-lsm.csv"; link.click(); URL.revokeObjectURL(url);
});

function renderAll() { renderCards(); renderBalance(); renderHistory(); renderAdmin(); fillCardSelects(); }
document.getElementById("physicalDay").value = new Date().toISOString().slice(0,10);
renderAll();
