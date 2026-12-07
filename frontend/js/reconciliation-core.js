const DATE_COLUMNS = ["fecha", "date", "fecha_movimiento", "fecha_registro"];
const AMOUNT_COLUMNS = ["monto", "valor", "amount", "importe", "total"];
const TYPE_COLUMNS = ["tipo_movimiento", "tipo_de_movimiento", "naturaleza", "tipo", "debe_haber", "debit_credit"];

export function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeReference(value) {
  return String(value ?? "").trim().toUpperCase();
}

export function parseLocalDate(value) {
  const parts = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!parts) return null;

  const year = Number(parts[1]);
  const month = Number(parts[2]);
  const day = Number(parts[3]);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

export function daysBetween(first, second) {
  if (!first || !second) return Number.POSITIVE_INFINITY;
  return Math.abs((first.getTime() - second.getTime()) / 86400000);
}

function textSimilarity(first, second) {
  const firstWords = descriptionTokens(first);
  const secondWords = descriptionTokens(second);
  if (!firstWords.size || !secondWords.size) return 0;

  const sharedWords = [...firstWords].filter(word => secondWords.has(word)).length;
  return sharedWords / Math.min(firstWords.size, secondWords.size);
}

function descriptionTokens(value) {
  return new Set(normalizeText(value).split(" ").filter(word => word.length > 3));
}

function validThousandsGroups(value, separator) {
  const groups = value.split(separator);
  return (
    groups.length > 1 &&
    /^[0-9]{1,3}$/.test(groups[0]) &&
    groups.slice(1).every(group => /^[0-9]{3}$/.test(group))
  );
}

export function parseCsvAmount(value) {
  let clean = String(value ?? "").trim();
  if (!clean) return Number.NaN;

  let negative = false;
  if (clean.startsWith("(") || clean.endsWith(")")) {
    if (!(clean.startsWith("(") && clean.endsWith(")"))) return Number.NaN;
    negative = true;
    clean = clean.slice(1, -1);
  }

  clean = clean
    .replace(/COP/gi, "")
    .replace(/\$/g, "")
    .replace(/[\s\u00a0]/g, "")
    .replace(/\u2212/g, "-");

  const signMatch = clean.match(/^([+-]?)(.*)$/);
  if (!signMatch) return Number.NaN;
  if (negative && signMatch[1]) return Number.NaN;
  negative = negative || signMatch[1] === "-";
  const unsigned = signMatch[2];
  if (!/^[0-9][0-9.,]*$/.test(unsigned)) return Number.NaN;

  const lastDot = unsigned.lastIndexOf(".");
  const lastComma = unsigned.lastIndexOf(",");
  let integerPart = unsigned;
  let decimalPart = "";

  if (lastDot !== -1 && lastComma !== -1) {
    const decimalSeparator = lastDot > lastComma ? "." : ",";
    const groupingSeparator = decimalSeparator === "." ? "," : ".";
    const separatorIndex = Math.max(lastDot, lastComma);
    const groupedInteger = unsigned.slice(0, separatorIndex);
    decimalPart = unsigned.slice(separatorIndex + 1);
    if (!/^[0-9]{1,2}$/.test(decimalPart)) return Number.NaN;

    if (groupedInteger.includes(groupingSeparator)) {
      if (!validThousandsGroups(groupedInteger, groupingSeparator)) return Number.NaN;
      integerPart = groupedInteger.split(groupingSeparator).join("");
    } else {
      if (!/^[0-9]+$/.test(groupedInteger)) return Number.NaN;
      integerPart = groupedInteger;
    }
  } else {
    const separator = lastDot !== -1 ? "." : lastComma !== -1 ? "," : "";
    if (separator) {
      const count = unsigned.split(separator).length - 1;
      if (count > 1) {
        if (!validThousandsGroups(unsigned, separator)) return Number.NaN;
        integerPart = unsigned.split(separator).join("");
      } else {
        const [whole, fraction] = unsigned.split(separator);
        if (!whole || !fraction) return Number.NaN;
        if (/^[0-9]{3}$/.test(fraction) && /^[0-9]{1,3}$/.test(whole)) {
          integerPart = `${whole}${fraction}`;
        } else if (/^[0-9]{1,2}$/.test(fraction)) {
          integerPart = whole;
          decimalPart = fraction;
        } else {
          return Number.NaN;
        }
      }
    }
  }

  if (!/^[0-9]+$/.test(integerPart)) return Number.NaN;
  const cents = Number(integerPart) * 100 + Number(decimalPart.padEnd(2, "0") || 0);
  if (!Number.isSafeInteger(cents)) return Number.NaN;
  return negative ? -cents : cents;
}

function detectDelimiter(text) {
  let commaCount = 0;
  let semicolonCount = 0;
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    const next = text[index + 1];
    if (character === '"' && quoted && next === '"') {
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (!quoted && (character === "\n" || character === "\r")) {
      break;
    } else if (!quoted && character === ",") {
      commaCount += 1;
    } else if (!quoted && character === ";") {
      semicolonCount += 1;
    }
  }
  return semicolonCount > commaCount ? ";" : ",";
}

export function parseCsv(text) {
  const content = String(text ?? "").replace(/^\uFEFF/, "");
  const delimiter = detectDelimiter(content);
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  let afterQuote = false;
  let lineNumber = 1;
  let rowStartLine = 1;

  const pushRow = () => {
    row.push(field.trim());
    if (row.some(value => value !== "")) rows.push({ values: row, lineNumber: rowStartLine });
    row = [];
    field = "";
    afterQuote = false;
  };

  for (let index = 0; index < content.length; index += 1) {
    const character = content[index];
    const next = content[index + 1];

    if (quoted) {
      if (character === '"' && next === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
        afterQuote = true;
      } else {
        if (character === "\r" || character === "\n") {
          if (character === "\r" && next === "\n") index += 1;
          lineNumber += 1;
          field += "\n";
        } else {
          field += character;
        }
      }
    } else if (character === '"') {
      if (field.trim() !== "" || afterQuote) {
        throw new Error(`El CSV contiene comillas fuera de lugar en la fila ${lineNumber}.`);
      }
      field = "";
      quoted = true;
    } else if (character === delimiter) {
      row.push(field.trim());
      field = "";
      afterQuote = false;
    } else if (character === "\r" || character === "\n") {
      if (character === "\r" && next === "\n") index += 1;
      pushRow();
      lineNumber += 1;
      rowStartLine = lineNumber;
    } else if (afterQuote && character.trim() !== "") {
      throw new Error(`El CSV contiene texto inesperado después de una comilla en la fila ${lineNumber}.`);
    } else if (!afterQuote) {
      field += character;
    }
  }

  if (quoted) throw new Error(`El CSV tiene una comilla sin cerrar en la fila ${rowStartLine}.`);
  pushRow();
  if (rows.length < 2) throw new Error("El archivo CSV debe incluir encabezados y al menos una fila.");

  const headers = rows[0].values.map(header => normalizeText(header).replace(/ /g, "_"));
  if (headers.some(header => !header)) throw new Error("El CSV contiene encabezados vacíos.");
  if (new Set(headers).size !== headers.length) throw new Error("El CSV contiene encabezados repetidos.");

  const records = rows.slice(1).map(({ values, lineNumber: rowNumber }) => {
    if (values.length > headers.length) {
      throw new Error(`La fila ${rowNumber} tiene más columnas que los encabezados del CSV.`);
    }
    const record = {};
    headers.forEach((header, columnIndex) => {
      record[header] = values[columnIndex] || "";
    });
    return { record, rowIndex: rowNumber };
  });

  return { headers, records };
}

export function findCsvValue(record, names) {
  for (const name of names) {
    if (record[name] !== undefined && record[name] !== "") return record[name];
  }
  return "";
}

export function normalizeCsvDate(value) {
  const trimmed = String(value ?? "").trim();
  let match = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  let year;
  let month;
  let day;

  if (match) {
    [, year, month, day] = match;
  } else {
    match = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
    if (!match) return "";
    [, day, month, year] = match;
  }

  const yearNumber = Number(year);
  const monthNumber = Number(month);
  const dayNumber = Number(day);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(yearNumber, monthNumber - 1, dayNumber);
  if (
    date.getUTCFullYear() !== yearNumber ||
    date.getUTCMonth() !== monthNumber - 1 ||
    date.getUTCDate() !== dayNumber
  ) {
    return "";
  }

  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function normalizeDirection(value, amount) {
  const direction = normalizeText(value);
  if (/\b(debito|debit|retiro|egreso|cargo|salida)\b/.test(direction)) return -Math.abs(amount);
  if (/\b(credito|credit|deposito|ingreso|abono|entrada)\b/.test(direction)) return Math.abs(amount);
  return amount;
}

export function csvToMovements(text, source) {
  const { headers, records } = parseCsv(text);
  const hasColumn = columns => columns.some(column => headers.includes(column));
  if (!hasColumn(DATE_COLUMNS)) {
    throw new Error(`El CSV de ${source} debe incluir una columna de fecha.`);
  }
  if (!hasColumn(AMOUNT_COLUMNS)) {
    throw new Error(`El CSV de ${source} debe incluir una columna de monto.`);
  }

  return records.map(({ record, rowIndex }) => {
    const date = normalizeCsvDate(findCsvValue(record, DATE_COLUMNS));
    const amountText = findCsvValue(record, AMOUNT_COLUMNS);
    const parsedAmount = parseCsvAmount(amountText);
    const direction = findCsvValue(record, TYPE_COLUMNS);
    const description = findCsvValue(record, ["concepto", "descripcion", "description", "detalle", "memo"]);
    const reference = findCsvValue(record, ["referencia", "reference", "documento", "id", "numero_documento"]);

    if (!date || !Number.isFinite(parsedAmount)) {
      throw new Error(`La fila ${rowIndex} de ${source} no tiene una fecha o monto válido.`);
    }

    return {
      id: `${source}-${rowIndex}`,
      date,
      reference: reference.trim(),
      description: description.trim(),
      amount: normalizeDirection(direction, parsedAmount),
    };
  });
}

function getMatchEvidence(bank, ledger) {
  const dayDistance = daysBetween(parseLocalDate(bank.date), parseLocalDate(ledger.date));
  const bankReference = normalizeReference(bank.reference);
  const referenceMatches = Boolean(bankReference && bankReference === normalizeReference(ledger.reference));
  return {
    amountMatches: bank.amount === ledger.amount,
    referenceMatches,
    dayDistance,
    descriptionScore: textSimilarity(bank.description, ledger.description),
  };
}

function buildResult(bank, ledger, confidence, status, matchEvidence = null) {
  const bankAmount = bank?.amount ?? null;
  const ledgerAmount = ledger?.amount ?? null;
  const difference = bankAmount !== null && ledgerAmount !== null
    ? bankAmount - ledgerAmount
    : bankAmount ?? ledgerAmount ?? 0;

  if (bank && ledger && difference !== 0 && status === "matched") status = "discrepancy";
  return {
    id: bank?.id || ledger?.id,
    date: bank?.date || ledger?.date || "",
    bank,
    ledger,
    difference,
    confidence,
    status,
    matchEvidence,
  };
}

function countReferences(movements) {
  const counts = new Map();
  movements.forEach(movement => {
    const reference = normalizeReference(movement.reference);
    if (reference) counts.set(reference, (counts.get(reference) || 0) + 1);
  });
  return counts;
}

function addNestedIndex(index, firstKey, secondKey, value) {
  let secondIndex = index.get(firstKey);
  if (!secondIndex) {
    secondIndex = new Map();
    index.set(firstKey, secondIndex);
  }
  let values = secondIndex.get(secondKey);
  if (!values) {
    values = [];
    secondIndex.set(secondKey, values);
  }
  values.push(value);
}

function addCandidates(target, indexedValues) {
  indexedValues?.forEach(value => target.add(value));
}

export function reconcileMovements(bankMovements, ledgerMovements) {
  const candidates = [];
  const bankReferenceCounts = countReferences(bankMovements);
  const ledgerReferenceCounts = countReferences(ledgerMovements);
  const ledgerByReference = new Map();
  const ledgerByReferenceDay = new Map();
  const ledgerByAmountDay = new Map();
  const ledgerByAmountToken = new Map();

  ledgerMovements.forEach((ledger, ledgerIndex) => {
    const reference = normalizeReference(ledger.reference);
    if (reference) {
      if (!ledgerByReference.has(reference)) ledgerByReference.set(reference, []);
      ledgerByReference.get(reference).push(ledgerIndex);
    }

    const date = parseLocalDate(ledger.date);
    if (date) {
      const day = date.getTime() / 86400000;
      if (reference) addNestedIndex(ledgerByReferenceDay, reference, day, ledgerIndex);
      addNestedIndex(ledgerByAmountDay, ledger.amount, day, ledgerIndex);
    }

    let tokensByAmount = ledgerByAmountToken.get(ledger.amount);
    if (!tokensByAmount) {
      tokensByAmount = new Map();
      ledgerByAmountToken.set(ledger.amount, tokensByAmount);
    }
    descriptionTokens(ledger.description).forEach(token => {
      if (!tokensByAmount.has(token)) tokensByAmount.set(token, []);
      tokensByAmount.get(token).push(ledgerIndex);
    });
  });

  bankMovements.forEach((bank, bankIndex) => {
    const possibleLedgerIndexes = new Set();
    const reference = normalizeReference(bank.reference);
    const matchingReferences = ledgerByReference.get(reference) || [];
    const referenceIsUnique =
      reference &&
      bankReferenceCounts.get(reference) === 1 &&
      ledgerReferenceCounts.get(reference) === 1;

    if (referenceIsUnique) addCandidates(possibleLedgerIndexes, matchingReferences);

    const date = parseLocalDate(bank.date);
    const day = date ? date.getTime() / 86400000 : null;
    if (day !== null) {
      for (let offset = -2; offset <= 2; offset += 1) {
        addCandidates(possibleLedgerIndexes, ledgerByAmountDay.get(bank.amount)?.get(day + offset));
        if (reference) {
          addCandidates(possibleLedgerIndexes, ledgerByReferenceDay.get(reference)?.get(day + offset));
        }
      }
    }

    const tokensByAmount = ledgerByAmountToken.get(bank.amount);
    descriptionTokens(bank.description).forEach(token => {
      addCandidates(possibleLedgerIndexes, tokensByAmount?.get(token));
    });

    possibleLedgerIndexes.forEach(ledgerIndex => {
      const ledger = ledgerMovements[ledgerIndex];
      const evidence = getMatchEvidence(bank, ledger);
      const corroboratedReference =
        evidence.amountMatches &&
        (evidence.dayDistance <= 2 || evidence.descriptionScore >= 0.5);
      const corroboratedDiscrepancy =
        evidence.dayDistance <= 2 && evidence.descriptionScore >= 0.5;
      if (
        !(evidence.referenceMatches && (referenceIsUnique || corroboratedReference || corroboratedDiscrepancy)) &&
        !(evidence.amountMatches && (evidence.dayDistance <= 2 || evidence.descriptionScore >= 0.5))
      ) return;

      const score =
        (evidence.amountMatches ? 50 : 0) +
        (evidence.referenceMatches ? 35 : 0) +
        (evidence.dayDistance <= 2 ? 15 - evidence.dayDistance * 3 : 0) +
        (evidence.descriptionScore >= 0.5 ? 10 : 0);
      candidates.push({ bankIndex, ledgerIndex, evidence, score });
    });
  });

  candidates.sort((first, second) =>
    second.score - first.score ||
    first.bankIndex - second.bankIndex ||
    first.ledgerIndex - second.ledgerIndex,
  );

  const usedBank = new Set();
  const usedLedger = new Set();
  const results = [];

  candidates.forEach(({ bankIndex, ledgerIndex, evidence, score }) => {
    if (usedBank.has(bankIndex) || usedLedger.has(ledgerIndex)) return;
    const bank = bankMovements[bankIndex];
    const ledger = ledgerMovements[ledgerIndex];
    const confidence =
      evidence.referenceMatches && evidence.amountMatches && evidence.dayDistance <= 2
        ? 100
        : Math.min(98, Math.max(0, score));
    results.push(
      buildResult(bank, ledger, confidence, evidence.amountMatches ? "matched" : "discrepancy", evidence),
    );
    usedBank.add(bankIndex);
    usedLedger.add(ledgerIndex);
  });

  bankMovements.forEach((bank, bankIndex) => {
    if (!usedBank.has(bankIndex)) results.push(buildResult(bank, null, 0, "pending"));
  });
  ledgerMovements.forEach((ledger, ledgerIndex) => {
    if (!usedLedger.has(ledgerIndex)) results.push(buildResult(null, ledger, 0, "unmatched"));
  });

  return results.sort((first, second) => String(second.date || "").localeCompare(String(first.date || "")));
}

export function describeMatch(result) {
  if (result.status === "pending") return "Este movimiento bancario no tiene un registro contable asociado.";
  if (result.status === "unmatched") return "Este registro contable no tiene un movimiento bancario asociado.";

  const evidence = result.matchEvidence;
  const reasons = [];
  if (evidence.referenceMatches) reasons.push("referencia coincidente");
  if (evidence.amountMatches) reasons.push("monto coincidente");
  if (Number.isFinite(evidence.dayDistance)) {
    reasons.push(`fechas separadas por ${evidence.dayDistance} día(s)`);
  }
  if (evidence.descriptionScore >= 0.5) reasons.push("conceptos similares");
  const basis = reasons.length ? reasons.join(", ") : "los datos disponibles";

  if (result.status === "discrepancy") {
    return `El cruce se apoya en ${basis}; los montos difieren.`;
  }
  return `Coinciden ${basis}.`;
}
