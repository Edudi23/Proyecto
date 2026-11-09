"use strict";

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

function toMoney(value) {
  return Number.isFinite(value)
    ? new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(value / 100)
    : "$ 0";
}

function parseLocalDate(value) {
  if (!value) return null;
  const parts = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
}

function daysBetween(first, second) {
  if (!first || !second) return Number.POSITIVE_INFINITY;
  return Math.abs(Math.round((first.getTime() - second.getTime()) / 86400000));
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function textSimilarity(first, second) {
  const a = normalizeText(first);
  const b = normalizeText(second);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  let matches = 0;
  shorter.split(" ").forEach(word => {
    if (word.length > 3 && longer.includes(word)) matches += 1;
  });
  return matches / Math.max(shorter.split(" ").filter(word => word.length > 3).length, 1);
}

function reconcile() {
  const ledgerAvailable = [...ledgerMovements];
  const bankAvailable = [...bankMovements];
  const results = [];
  const consumedLedger = new Set();
  const consumedBank = new Set();

  bankMovements.forEach((bank, bankIndex) => {
    let bestIndex = -1;
    let bestScore = -1;

    ledgerAvailable.forEach((ledger, ledgerIndex) => {
      if (consumedLedger.has(ledger.id)) return;
      const amountMatches = bank.amount === ledger.amount;
      const dayDistance = daysBetween(parseLocalDate(bank.date), parseLocalDate(ledger.date));
      const referenceMatches = Boolean(bank.reference && ledger.reference && bank.reference === ledger.reference);
      const descriptionScore = textSimilarity(bank.description, ledger.description);
      let score = 0;

      if (amountMatches) score += 50;
      if (referenceMatches) score += 35;
      if (dayDistance <= 2) score += 15 - dayDistance * 3;
      if (descriptionScore >= 0.5) score += 10;

      if ((amountMatches || referenceMatches) && score > bestScore) {
        bestScore = score;
        bestIndex = ledgerIndex;
      }
    });

    if (bestIndex >= 0) {
      const ledger = ledgerAvailable[bestIndex];
      consumedLedger.add(ledger.id);
      consumedBank.add(bank.id);
      const dayDistance = daysBetween(parseLocalDate(bank.date), parseLocalDate(ledger.date));
      const referenceMatches = bank.reference === ledger.reference && Boolean(bank.reference);
      const confidence = referenceMatches && bank.amount === ledger.amount && dayDistance <= 2
        ? 100
        : Math.min(98, Math.max(82, bestScore));
      results.push(buildResult(bank, ledger, confidence, bank.amount === ledger.amount ? "matched" : "discrepancy"));
    }
  });

  bankAvailable.forEach(bank => {
    if (!consumedBank.has(bank.id)) results.push(buildResult(bank, null, 0, "pending"));
  });
  ledgerAvailable.forEach(ledger => {
    if (!consumedLedger.has(ledger.id)) results.push(buildResult(null, ledger, 0, "unmatched"));
  });

  reconciliationResults = results.sort((first, second) =>
    String(second.date || "").localeCompare(String(first.date || "")));
  render();
}

function buildResult(bank, ledger, confidence, status) {
  const bankAmount = bank?.amount ?? null;
  const ledgerAmount = ledger?.amount ?? null;
  const difference = bankAmount !== null && ledgerAmount !== null ? bankAmount - ledgerAmount : bankAmount ?? ledgerAmount ?? 0;
  const date = bank?.date || ledger?.date || "";

  if (bank && ledger && difference !== 0 && status === "matched") {
    status = "discrepancy";
  }

  return {
    id: bank?.id || ledger?.id,
    date,
    bank,
    ledger,
    difference,
    confidence,
    status,
  };
}

function formatDate(value) {
  const date = parseLocalDate(value);
  return date
    ? new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short", year: "numeric" }).format(date)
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
  const discrepancies = reconciliationResults.filter(result =>
    ["discrepancy", "pending", "unmatched"].includes(result.status)).length;
  const discrepancyAmount = reconciliationResults
    .filter(result => ["discrepancy", "pending", "unmatched"].includes(result.status))
    .reduce((total, result) => total + Math.abs(result.difference), 0);
  const totalPairs = reconciliationResults.length;

  document.querySelector("#bank-total-count").textContent = bankMovements.length;
  document.querySelector("#ledger-total-count").textContent = ledgerMovements.length;
  document.querySelector("#bank-total-amount").textContent = toMoney(bankAmount);
  document.querySelector("#ledger-total-amount").textContent = toMoney(ledgerAmount);
  document.querySelector("#matched-count").textContent = matched;
  document.querySelector("#matched-percentage").textContent =
    `${totalPairs ? Math.round((matched / totalPairs) * 100) : 0}% conciliado`;
  document.querySelector("#discrepancy-count").textContent = discrepancies;
  document.querySelector("#discrepancy-amount").textContent = toMoney(discrepancyAmount);

  document.querySelector("#all-filter-count").textContent = reconciliationResults.length;
  document.querySelector("#matched-filter-count").textContent = matched;
  document.querySelector("#pending-filter-count").textContent =
    reconciliationResults.filter(result => ["pending", "unmatched"].includes(result.status)).length;
  document.querySelector("#discrepancy-filter-count").textContent =
    reconciliationResults.filter(result => result.status === "discrepancy" ||
      (result.status === "pending" && result.bank) ||
      (result.status === "unmatched" && result.ledger)).length;
}

function movementLabel(movement) {
  return movement
    ? `<span class="movement-name"><strong>${escapeHtml(movement.description)}</strong><small>${escapeHtml(movement.reference || "Sin referencia")}</small></span>`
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
  return ["discrepancy", "pending", "unmatched"].includes(result.status);
}

function renderTable() {
  const filtered = reconciliationResults.filter(matchesFilters);
  elements.resultsBody.innerHTML = filtered.map((result, index) => {
    const differenceClass = result.difference === 0 ? "zero" : "positive";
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
  let reason = "Los movimientos cumplen las reglas de monto, fecha y referencia.";

  if (result.status === "discrepancy") {
    reason = `Existe una diferencia de ${toMoney(Math.abs(result.difference))} entre el extracto y el registro contable.`;
  } else if (result.status === "pending") {
    reason = "Este movimiento bancario no tiene un registro contable asociado.";
  } else if (result.status === "unmatched") {
    reason = "Este registro contable no tiene un movimiento bancario asociado.";
  }

  document.querySelector("#detail-title").textContent =
    result.status === "matched" ? "Coincidencia encontrada" : "Revisar discrepancia";
  document.querySelector("#detail-content").innerHTML = `
    <div class="detail-grid">
      <div class="detail-item"><small>Banco</small><strong>${escapeHtml(result.bank?.description || "Sin movimiento")}</strong></div>
      <div class="detail-item"><small>Contabilidad</small><strong>${escapeHtml(result.ledger?.description || "Sin registro")}</strong></div>
      <div class="detail-item"><small>Monto bancario</small><strong>${bankAmount}</strong></div>
      <div class="detail-item"><small>Monto contable</small><strong>${ledgerAmount}</strong></div>
      <div class="detail-item"><small>Fecha</small><strong>${formatDate(result.date)}</strong></div>
      <div class="detail-item"><small>Confianza</small><strong>${result.confidence || 0}%</strong></div>
    </div>
    <p class="detail-reason">${reason}</p>
  `;
  elements.detailDialog.showModal();
}

function parseCsvAmount(value) {
  const clean = String(value ?? "")
    .replace(/\s/g, "")
    .replace(/[$COPcop]/g, "");
  const normalized = clean.includes(",") && clean.includes(".")
    ? clean.replace(/\./g, "").replace(",", ".")
    : clean.replace(",", ".");
  return Math.round(Number(normalized) * 100);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const countDelimiter = delimiter => {
    let count = 0;
    let isQuoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const character = text[index];
      if (character === '"') {
        if (isQuoted && text[index + 1] === '"') index += 1;
        else isQuoted = !isQuoted;
      } else if (character === delimiter && !isQuoted) {
        count += 1;
      }
    }
    return count;
  };
  const delimiterCandidate = countDelimiter(";") > countDelimiter(",") ? ";" : ",";

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];
    if (character === '"' && quoted && next === '"') {
      field += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === delimiterCandidate && !quoted) {
      row.push(field.trim());
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && next === "\n") index += 1;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows.length < 2) throw new Error("El archivo CSV debe incluir encabezados y al menos una fila.");

  const headers = rows.shift().map(header => normalizeText(header).replace(/ /g, "_"));
  return rows.map((values, rowIndex) => {
    const record = {};
    headers.forEach((header, columnIndex) => {
      record[header] = values[columnIndex]?.trim() || "";
    });
    return { record, rowIndex: rowIndex + 2 };
  });
}

function findCsvValue(record, names) {
  for (const name of names) {
    if (record[name] !== undefined && record[name] !== "") return record[name];
  }
  return "";
}

function normalizeCsvDate(value) {
  const trimmed = String(value ?? "").trim();
  let match = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (match) return `${match[1]}-${match[2].padStart(2, "0")}-${match[3].padStart(2, "0")}`;

  match = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (match) return `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return "";
}

function csvToMovements(text, source) {
  const parsedRows = parseCsv(text);
  const movements = [];

  parsedRows.forEach(({ record, rowIndex }) => {
    const date = normalizeCsvDate(findCsvValue(record, ["fecha", "date", "fecha_movimiento"]));
    const amountText = findCsvValue(record, ["monto", "valor", "amount", "importe", "total"]);
    const amount = parseCsvAmount(amountText);
    const description = findCsvValue(record, ["concepto", "descripcion", "description", "detalle", "memo"]);
    const reference = findCsvValue(record, ["referencia", "reference", "documento", "id"]);

    if (!date || !Number.isFinite(amount / 100)) {
      throw new Error(`La fila ${rowIndex} de ${source} no tiene una fecha o monto válido.`);
    }

    movements.push({
      id: `${source}-${rowIndex}`,
      date,
      reference: reference.trim(),
      description: description.trim() || "Movimiento sin concepto",
      amount,
    });
  });

  return movements;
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
  importedBankFile = elements.bankFile.files[0] || null;
  elements.bankFileName.textContent = importedBankFile?.name || "Seleccionar archivo CSV";
});

elements.ledgerFile.addEventListener("change", () => {
  importedLedgerFile = elements.ledgerFile.files[0] || null;
  elements.ledgerFileName.textContent = importedLedgerFile?.name || "Seleccionar archivo CSV";
});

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
    const file = [...event.dataTransfer.files].find(candidate =>
      candidate.name.toLowerCase().endsWith(".csv"));
    if (!file) {
      elements.importMessage.textContent = "Selecciona únicamente un archivo CSV.";
      return;
    }
    onFileSelected(file);
    nameElement.textContent = file.name;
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
    if (bankCsv) syncControlsWithCsv(bankCsv, bankMovements);
    else if (ledgerCsv) syncControlsWithCsv(ledgerCsv, ledgerMovements);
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
  elements.bankFileName.textContent = "Seleccionar archivo CSV";
  elements.ledgerFileName.textContent = "Seleccionar archivo CSV";
  elements.importMessage.textContent = "";
  elements.accountSelect.value = "";
  elements.accountSelect.setAttribute("aria-valuetext", "");
  clearPeriod();
  reconcile();
});

function syncControlsWithCsv(csvText, movements) {
  const [firstRow] = parseCsv(csvText);
  if (!firstRow) return;

  if (movements.length) {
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

  if (bank || accountType) {
    const accountValue = bank && accountType && !bank.includes(accountType)
      ? `${bank} - ${accountType}`
      : bank || accountType;
    elements.accountSelect.value = accountValue.trim();
    elements.accountSelect.setAttribute("aria-valuetext", accountValue.trim());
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
