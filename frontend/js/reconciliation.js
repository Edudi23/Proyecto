import {
  csvToMovements,
  describeMatch,
  findCsvValue,
  normalizeText,
  parseCsv,
  parseLocalDate,
  reconcileMovements,
} from "./reconciliation-core.js";

const elements = {
  bankFile: document.querySelector("#bank-file"),
  ledgerFile: document.querySelector("#ledger-file"),
  bankFileName: document.querySelector("#bank-file-name"),
  ledgerFileName: document.querySelector("#ledger-file-name"),
  importPanel: document.querySelector("#import-panel"),
  importMessage: document.querySelector("#import-message"),
  resultsBody: document.querySelector("#results-body"),
  emptyState: document.querySelector("#empty-state"),
  search: document.querySelector("#movement-search"),
  detailDialog: document.querySelector("#detail-dialog"),
  accountSelect: document.querySelector("#account-select"),
  accountOptions: document.querySelector("#account-options"),
  periodDay: document.querySelector("#period-day"),
  periodMonth: document.querySelector("#period-month"),
  periodYear: document.querySelector("#period-year"),
  periodDatePicker: document.querySelector("#period-date-picker"),
  periodCalendarButton: document.querySelector("#period-calendar-button"),
  runImport: document.querySelector("#run-import"),
};

let bankMovements = [];
let ledgerMovements = [];
let reconciliationResults = [];
let activeFilter = "all";
let importedBankFile = null;
let importedLedgerFile = null;
let importInProgress = false;
const MAX_CSV_FILE_SIZE = 5 * 1024 * 1024;
const DEFAULT_CSV_FILE_LABEL = "Seleccionar archivo CSV";

function reconcile() {
  reconciliationResults = reconcileMovements(bankMovements, ledgerMovements);
  render();
}

function toMoney(value) {
  return Number.isFinite(value)
    ? new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value / 100)
    : "$ 0";
}

function formatDate(value) {
  const date = parseLocalDate(value);
  return date
    ? new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(date)
    : "Sin fecha";
}

function statusLabel(status) {
  const labels = {
    matched: "Conciliado",
    discrepancy: "Diferencia",
    pending: "Sin contable",
    unmatched: "Sin banco",
  };
  return labels[status] || status;
}

function render() {
  renderMetrics();
  renderTable();
}

function renderMetrics() {
  const bankAmount = bankMovements.reduce((total, movement) => total + movement.amount, 0);
  const ledgerAmount = ledgerMovements.reduce((total, movement) => total + movement.amount, 0);
  const matched = reconciliationResults.filter(result => result.status === "matched").length;
  const discrepancies = reconciliationResults.filter(result => result.status === "discrepancy").length;
  const discrepancyAmount = reconciliationResults
    .filter(result => result.status === "discrepancy")
    .reduce((total, result) => total + Math.abs(result.difference), 0);

  document.querySelector("#bank-total-count").textContent = bankMovements.length;
  document.querySelector("#ledger-total-count").textContent = ledgerMovements.length;
  document.querySelector("#bank-total-amount").textContent = toMoney(bankAmount);
  document.querySelector("#ledger-total-amount").textContent = toMoney(ledgerAmount);
  document.querySelector("#matched-count").textContent = matched;
  document.querySelector("#matched-percentage").textContent =
    `${bankMovements.length ? Math.round((matched / bankMovements.length) * 100) : 0}% conciliado`;
  document.querySelector("#discrepancy-count").textContent = discrepancies;
  document.querySelector("#discrepancy-amount").textContent = toMoney(discrepancyAmount);

  document.querySelector("#all-filter-count").textContent = reconciliationResults.length;
  document.querySelector("#matched-filter-count").textContent = matched;
  document.querySelector("#pending-filter-count").textContent =
    reconciliationResults.filter(result => ["pending", "unmatched"].includes(result.status)).length;
  document.querySelector("#discrepancy-filter-count").textContent =
    reconciliationResults.filter(result => result.status === "discrepancy").length;
}

function movementLabel(movement) {
  return movement
    ? `<span class="movement-name"><strong>${escapeHtml(movement.description || "Movimiento sin concepto")}</strong><small>${escapeHtml(movement.reference || "Sin referencia")}</small></span>`
    : '<span class="movement-name"><strong>Sin movimiento</strong><small>—</small></span>';
}

function escapeHtml(value) {
  const container = document.createElement("div");
  container.textContent = String(value ?? "");
  return container.innerHTML;
}

function matchesFilters(result) {
  const query = normalizeText(elements.search.value);
  const searchable = normalizeText([
    result.bank?.description,
    result.bank?.reference,
    result.ledger?.description,
    result.ledger?.reference,
  ].join(" "));

  if (query && !searchable.includes(query)) return false;
  if (activeFilter === "all") return true;
  if (activeFilter === "matched") return result.status === "matched";
  if (activeFilter === "pending") return ["pending", "unmatched"].includes(result.status);
  return result.status === "discrepancy";
}

function renderTable() {
  const filtered = reconciliationResults.filter(matchesFilters);
  elements.resultsBody.innerHTML = filtered.map(result => {
    const differenceClass = result.difference === 0 ? "zero" : result.difference > 0 ? "positive" : "negative";
    return `
      <tr>
        <td><span class="status ${result.status}">${statusLabel(result.status)}</span></td>
        <td>${formatDate(result.date)}</td>
        <td>${movementLabel(result.bank)}</td>
        <td>${movementLabel(result.ledger)}</td>
        <td class="number">${result.bank ? toMoney(result.bank.amount) : "—"}</td>
        <td class="number">${result.ledger ? toMoney(result.ledger.amount) : "—"}</td>
        <td class="number difference ${differenceClass}">
          ${result.bank && result.ledger ? toMoney(result.difference) : "—"}
        </td>
        <td><button class="action-button" type="button" data-result-index="${reconciliationResults.indexOf(result)}">Ver detalle</button></td>
      </tr>`;
  }).join("");

  elements.emptyState.hidden = filtered.length !== 0;
  document.querySelector(".table-scroll").hidden = filtered.length === 0;
}

function showDetail(result) {
  const bankAmount = result.bank ? toMoney(result.bank.amount) : "No disponible";
  const ledgerAmount = result.ledger ? toMoney(result.ledger.amount) : "No disponible";
  const reason = result.status === "discrepancy"
    ? `${describeMatch(result)} Diferencia: ${toMoney(Math.abs(result.difference))}.`
    : describeMatch(result);

  document.querySelector("#detail-title").textContent =
    result.status === "matched" ? "Coincidencia encontrada" : "Revisar movimiento";
  document.querySelector("#detail-content").innerHTML = `
    <div class="detail-grid">
      <div class="detail-item"><small>Banco</small><strong>${escapeHtml(result.bank ? result.bank.description || "Movimiento sin concepto" : "Sin movimiento")}</strong></div>
      <div class="detail-item"><small>Contabilidad</small><strong>${escapeHtml(result.ledger ? result.ledger.description || "Movimiento sin concepto" : "Sin registro")}</strong></div>
      <div class="detail-item"><small>Monto bancario</small><strong>${bankAmount}</strong></div>
      <div class="detail-item"><small>Monto contable</small><strong>${ledgerAmount}</strong></div>
      <div class="detail-item"><small>Fecha</small><strong>${formatDate(result.date)}</strong></div>
      <div class="detail-item"><small>Confianza</small><strong>${result.confidence || 0}%</strong></div>
    </div>
    <p class="detail-reason">${reason}</p>
  `;
  elements.detailDialog.showModal();
}

async function readCsv(file) {
  const text = await file.text();
  return text.replace(/^\uFEFF/, "");
}

document.querySelector("#open-import").addEventListener("click", () => {
  elements.importPanel.hidden = false;
});
document.querySelector("#close-import").addEventListener("click", () => {
  elements.importPanel.hidden = true;
});

elements.bankFile.addEventListener("change", () => {
  setCsvFile(elements.bankFile.files[0] || null, elements.bankFile, elements.bankFileName, file => {
    importedBankFile = file;
  }, true);
});

elements.ledgerFile.addEventListener("change", () => {
  setCsvFile(elements.ledgerFile.files[0] || null, elements.ledgerFile, elements.ledgerFileName, file => {
    importedLedgerFile = file;
  }, true);
});

function setCsvFile(file, fileInput, nameElement, onFileSelected, clearInvalid = false) {
  if (!file) {
    onFileSelected(null);
    nameElement.textContent = DEFAULT_CSV_FILE_LABEL;
    elements.importMessage.textContent = "";
    return;
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    elements.importMessage.textContent = "Selecciona únicamente archivos con extensión .csv.";
    if (clearInvalid) {
      onFileSelected(null);
      fileInput.value = "";
      nameElement.textContent = DEFAULT_CSV_FILE_LABEL;
    }
    return;
  }
  if (file.size > MAX_CSV_FILE_SIZE) {
    elements.importMessage.textContent = "Cada archivo CSV debe pesar máximo 5 MB.";
    if (clearInvalid) {
      onFileSelected(null);
      fileInput.value = "";
      nameElement.textContent = DEFAULT_CSV_FILE_LABEL;
    }
    return;
  }

  onFileSelected(file);
  nameElement.textContent = file.name;
  elements.importMessage.textContent = "";
}

function setupCsvDropZone(card, fileInput, nameElement, onFileSelected) {
  ["dragenter", "dragover"].forEach(eventName => {
    card.addEventListener(eventName, event => {
      event.preventDefault();
      card.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach(eventName => {
    card.addEventListener(eventName, event => {
      event.preventDefault();
      card.classList.remove("drag-over");
    });
  });

  card.addEventListener("drop", event => {
    const files = [...event.dataTransfer.files];
    if (files.length !== 1) {
      elements.importMessage.textContent = "Arrastra un solo archivo CSV a la vez.";
      return;
    }
    setCsvFile(files[0], fileInput, nameElement, onFileSelected);
  });
}

setupCsvDropZone(document.querySelectorAll(".upload-card")[0], elements.bankFile, elements.bankFileName, file => {
  importedBankFile = file;
});
setupCsvDropZone(document.querySelectorAll(".upload-card")[1], elements.ledgerFile, elements.ledgerFileName, file => {
  importedLedgerFile = file;
});

document.querySelector("#run-import").addEventListener("click", async () => {
  elements.importMessage.textContent = "";
  if (importInProgress) return;
  if (!importedBankFile && !importedLedgerFile) {
    elements.importMessage.textContent = "Selecciona al menos un archivo CSV para continuar.";
    return;
  }

  const operationButtonLabel = elements.runImport.textContent;
  importInProgress = true;
  elements.runImport.disabled = true;
  elements.runImport.textContent = "Conciliando...";

  try {
    let nextBankMovements = bankMovements;
    let nextLedgerMovements = ledgerMovements;
    let bankCsv = "";
    let ledgerCsv = "";

    if (importedBankFile) {
      bankCsv = await readCsv(importedBankFile);
      nextBankMovements = csvToMovements(bankCsv, "BANCO");
    }
    if (importedLedgerFile) {
      ledgerCsv = await readCsv(importedLedgerFile);
      nextLedgerMovements = csvToMovements(ledgerCsv, "CONTABLE");
    }

    bankMovements = nextBankMovements;
    ledgerMovements = nextLedgerMovements;
    if (bankCsv) {
      syncControlsWithCsv(bankCsv, bankMovements, { updateAccount: true, updatePeriod: true });
    } else if (ledgerCsv) {
      syncControlsWithCsv(ledgerCsv, ledgerMovements, {
        updateAccount: false,
        updatePeriod: bankMovements.length === 0,
      });
    }
    reconcile();
    elements.importPanel.hidden = true;
    elements.importMessage.textContent = "";
  } catch (error) {
    elements.importMessage.textContent = error instanceof Error ? error.message : "No fue posible importar el archivo.";
  } finally {
    importInProgress = false;
    elements.runImport.disabled = false;
    elements.runImport.textContent = operationButtonLabel;
  }
});

document.querySelector("#clear-data").addEventListener("click", () => {
  bankMovements = [];
  ledgerMovements = [];
  importedBankFile = null;
  importedLedgerFile = null;
  elements.bankFile.value = "";
  elements.ledgerFile.value = "";
  elements.bankFileName.textContent = DEFAULT_CSV_FILE_LABEL;
  elements.ledgerFileName.textContent = DEFAULT_CSV_FILE_LABEL;
  elements.importMessage.textContent = "";
  elements.importPanel.hidden = true;
  elements.accountSelect.value = "";
  elements.accountSelect.setAttribute("aria-valuetext", "");
  elements.accountOptions.hidden = true;
  clearPeriod();
  elements.search.value = "";
  activeFilter = "all";
  document.querySelectorAll(".filter-button").forEach(button => {
    const active = button.dataset.filter === activeFilter;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  reconcile();
});

function syncControlsWithCsv(csvText, movements, { updateAccount, updatePeriod }) {
  const [firstRow] = parseCsv(csvText).records;
  if (!firstRow) return;

  if (updatePeriod && movements.length) {
    const dates = movements.map(movement => movement.date).sort();
    setPeriodFromDate(dates[0]);
  }

  const bank = findCsvValue(firstRow.record, [
    "banco",
    "entidad_bancaria",
    "entidad",
    "nombre_banco",
    "banco_origen",
  ]);
  const accountType = findCsvValue(firstRow.record, [
    "tipo_cuenta",
    "tipo_de_cuenta",
    "producto_bancario",
    "producto",
  ]);

  if (!updateAccount) return;
  if (bank || accountType) {
    const accountValue = bank && accountType && !bank.includes(accountType)
      ? `${bank} - ${accountType}`
      : bank || accountType;
    elements.accountSelect.value = accountValue.trim();
    elements.accountSelect.setAttribute("aria-valuetext", accountValue.trim());
  } else {
    elements.accountSelect.value = "";
    elements.accountSelect.setAttribute("aria-valuetext", "");
  }
}

elements.accountSelect.addEventListener("change", () => {
  const accountName = elements.accountSelect.value.trim();
  elements.accountSelect.setAttribute("aria-valuetext", accountName || "Cuenta bancaria no definida");
});

const colombianBanks = [
  "Bancolombia",
  "Banco de Bogotá",
  "Davivienda",
  "BBVA Colombia",
  "Banco Popular",
  "Banco de Occidente",
  "Banco AV Villas",
  "Scotiabank Colpatria",
  "Itaú Colombia",
  "Banco Caja Social",
  "Bancoomeva",
  "Banco GNB Sudameris",
  "Banco Falabella",
  "Banco Pichincha",
  "Banco Agrario",
  "Bancamía",
  "Banco W",
  "Banco Serfinanza",
  "Banco Santander Colombia",
  "Banco Mundo Mujer",
  "Nu Colombia",
  "Nequi",
  "Daviplata",
];

const digitalBanks = ["Nu Colombia", "Nequi", "Daviplata"];
const traditionalBanks = colombianBanks.filter(bank => !digitalBanks.includes(bank));
const traditionalAccountTypes = [
  "Cuenta corriente",
  "Cuenta de ahorros",
  "Cuenta de nómina",
  "Cuenta electrónica",
  "Cuenta digital",
  "Cuenta empresarial",
  "Cuenta mancomunada",
  "Cuenta infantil o juvenil",
  "Cuenta de saldo cero",
  "CDT",
];
const colombianBankAccounts = [
  ...traditionalBanks.flatMap(bank =>
    traditionalAccountTypes.map(accountType => `${bank} - ${accountType}`),
  ),
  "Nu Colombia - Cuenta digital",
  "Nu Colombia - Cuenta de ahorros",
  "Nu Colombia - Cuenta remunerada",
  "Nu Colombia - Cuenta infantil o juvenil",
  "Nequi - Cuenta digital",
  "Nequi - Cuenta electrónica",
  "Nequi - Bolsillo",
  "Daviplata - Cuenta digital",
  "Daviplata - Cuenta electrónica",
  "Daviplata - Cuenta de ahorro de bajo monto",
  "Daviplata - Bolsillo",
];

let activeAccountIndex = -1;

function renderAccountOptions(query = "") {
  const normalizedQuery = normalizeText(query);
  const matches = colombianBankAccounts.filter(bank => normalizeText(bank).includes(normalizedQuery)).slice(0, 12);
  activeAccountIndex = -1;
  elements.accountOptions.replaceChildren();

  matches.forEach((bank, index) => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "account-option";
    option.dataset.bank = bank;
    option.role = "option";
    option.textContent = bank;
    option.addEventListener("mousedown", event => event.preventDefault());
    option.addEventListener("click", () => selectBank(bank));
    elements.accountOptions.append(option);
    if (index === activeAccountIndex) option.classList.add("active");
  });

  elements.accountOptions.hidden = matches.length === 0;
}

function selectBank(bank) {
  elements.accountSelect.value = bank;
  elements.accountSelect.setAttribute("aria-valuetext", bank);
  elements.accountOptions.hidden = true;
}

elements.accountSelect.addEventListener("focus", () => renderAccountOptions(elements.accountSelect.value));
elements.accountSelect.addEventListener("input", () => renderAccountOptions(elements.accountSelect.value));
elements.accountSelect.addEventListener("blur", () => {
  window.setTimeout(() => { elements.accountOptions.hidden = true; }, 100);
});
elements.accountSelect.addEventListener("keydown", event => {
  const options = [...elements.accountOptions.querySelectorAll(".account-option")];
  if (event.key === "Escape") {
    elements.accountOptions.hidden = true;
    return;
  }
  if (!options.length || !["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;

  event.preventDefault();
  if (event.key === "ArrowDown") activeAccountIndex = (activeAccountIndex + 1) % options.length;
  if (event.key === "ArrowUp") activeAccountIndex = (activeAccountIndex - 1 + options.length) % options.length;
  if (event.key === "Enter") {
    selectBank(options[Math.max(activeAccountIndex, 0)].dataset.bank);
    return;
  }
  options.forEach((option, index) => option.classList.toggle("active", index === activeAccountIndex));
  options[activeAccountIndex]?.scrollIntoView({ block: "nearest" });
});

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function updatePeriodDays() {
  const year = Number(elements.periodYear.value) || new Date().getFullYear();
  const month = Number(elements.periodMonth.value);
  const selectedDay = elements.periodDay.value;
  const totalDays = month ? daysInMonth(year, month) : 31;
  elements.periodDay.replaceChildren();
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Día";
  placeholder.disabled = true;
  placeholder.selected = !selectedDay;
  elements.periodDay.append(placeholder);

  for (let day = 1; day <= totalDays; day += 1) {
    const option = document.createElement("option");
    option.value = String(day).padStart(2, "0");
    option.textContent = String(day).padStart(2, "0");
    elements.periodDay.append(option);
  }

  if (selectedDay) elements.periodDay.value = String(Math.min(Number(selectedDay), totalDays)).padStart(2, "0");
}

function updatePeriodFromFields() {
  const year = Number(elements.periodYear.value);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return;
  updatePeriodDays();
  if (!elements.periodMonth.value || !elements.periodDay.value) return;
  const value = `${year}-${elements.periodMonth.value}-${elements.periodDay.value}`;
  elements.periodDatePicker.value = value;
  elements.periodDatePicker.setAttribute(
    "aria-valuetext",
    new Date(`${value}T12:00:00`).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" }),
  );
}

function setPeriodFromDate(value) {
  if (!value) return;
  const [year, month, day] = value.split("-");
  elements.periodYear.value = year;
  elements.periodMonth.value = month;
  updatePeriodDays();
  elements.periodDay.value = day;
  updatePeriodFromFields();
}

function clearPeriod() {
  elements.periodDay.value = "";
  elements.periodMonth.value = "";
  elements.periodYear.value = "";
  elements.periodDatePicker.value = "";
  elements.periodDatePicker.setAttribute("aria-valuetext", "");
  updatePeriodDays();
}

[elements.periodDay, elements.periodMonth, elements.periodYear].forEach(control => {
  control.addEventListener("change", updatePeriodFromFields);
});
elements.periodYear.addEventListener("input", () => {
  if (elements.periodYear.value.length === 4) updatePeriodFromFields();
});
elements.periodDatePicker.addEventListener("change", event => setPeriodFromDate(event.target.value));
elements.periodCalendarButton.addEventListener("click", () => {
  updatePeriodFromFields();
  if (typeof elements.periodDatePicker.showPicker === "function") {
    elements.periodDatePicker.showPicker();
  } else {
    elements.periodDatePicker.click();
  }
});

updatePeriodDays();
updatePeriodFromFields();

document.querySelectorAll(".filter-button").forEach(button => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter-button").forEach(item => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-selected", String(active));
    });
    renderTable();
  });
});

elements.search.addEventListener("input", renderTable);
elements.resultsBody.addEventListener("click", event => {
  const button = event.target.closest("[data-result-index]");
  if (!button) return;
  showDetail(reconciliationResults[Number(button.dataset.resultIndex)]);
});

reconcile();
