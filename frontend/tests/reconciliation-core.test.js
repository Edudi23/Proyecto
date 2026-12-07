import assert from "node:assert/strict";
import test from "node:test";
import {
  csvToMovements,
  normalizeCsvDate,
  parseCsv,
  parseCsvAmount,
  reconcileMovements,
} from "../js/reconciliation-core.js";

test("parses Colombian and international currency formats as integer cents", () => {
  assert.equal(parseCsvAmount("18.000"), 1_800_000);
  assert.equal(parseCsvAmount("18,000"), 1_800_000);
  assert.equal(parseCsvAmount("$ -185.000,00"), -18_500_000);
  assert.equal(parseCsvAmount("1,234.56"), 123_456);
  assert.equal(parseCsvAmount("1.234,56"), 123_456);
  assert.equal(parseCsvAmount("0,50"), 50);
  assert.ok(Number.isNaN(parseCsvAmount("")));
  assert.ok(Number.isNaN(parseCsvAmount("1.234,567")));
});

test("parses quoted CSV columns, date aliases, and debit direction", () => {
  const [movement] = csvToMovements(
    "\uFEFFFecha registro;Monto;Tipo movimiento;Referencia;Concepto\n" +
      '01/06/2026;18.000;Débito;A-1;"Pago; proveedor"',
    "BANCO",
  );

  assert.deepEqual(movement, {
    id: "BANCO-2",
    date: "2026-06-01",
    reference: "A-1",
    description: "Pago; proveedor",
    amount: -1_800_000,
  });
});

test("rejects malformed or incomplete CSV data with a row-specific error", () => {
  assert.throws(
    () => csvToMovements("monto,concepto\n1000,Pago", "BANCO"),
    /debe incluir una columna de fecha/,
  );
  assert.throws(
    () => csvToMovements("fecha,monto\n31/02/2026,1000", "BANCO"),
    /fila 2 de BANCO/,
  );
  assert.throws(
    () => csvToMovements("fecha,monto\n2026-02-28,", "BANCO"),
    /fila 2 de BANCO/,
  );
  assert.throws(
    () => parseCsv('fecha,monto\n2026-02-28,"1000'),
    /comilla sin cerrar/,
  );
  assert.throws(
    () => parseCsv("fecha,monto\n2026-02-28,1000,extra"),
    /más columnas/,
  );
});

test("normalizes valid dates and rejects impossible calendar dates", () => {
  assert.equal(normalizeCsvDate("2026/6/1"), "2026-06-01");
  assert.equal(normalizeCsvDate("31-02-2026"), "");
  assert.equal(normalizeCsvDate("0001-01-01"), "0001-01-01");
});

test("prioritizes the strongest match independent of bank row order", () => {
  const exact = {
    id: "bank-exact",
    date: "2026-06-01",
    amount: 10_000,
    reference: "R-1",
    description: "Pago proveedor",
  };
  const discrepancyCandidate = {
    id: "bank-difference",
    date: "2026-06-01",
    amount: 20_000,
    reference: "R-1",
    description: "Pago proveedor",
  };
  const ledger = [{
    id: "ledger-1",
    date: "2026-06-01",
    amount: 10_000,
    reference: "r-1",
    description: "Pago proveedor",
  }];

  [ [discrepancyCandidate, exact], [exact, discrepancyCandidate] ].forEach(bank => {
    const results = reconcileMovements(bank, ledger);
    const match = results.find(result => result.ledger);
    assert.equal(match.bank.id, "bank-exact");
    assert.equal(match.status, "matched");
    assert.equal(match.confidence, 100);
    assert.equal(results.filter(result => result.status === "pending").length, 1);
  });
});

test("reports amount discrepancies and leaves unsupported equal-amount pairs unmatched", () => {
  const discrepancy = reconcileMovements(
    [{
      id: "bank",
      date: "2026-06-01",
      amount: 15_000,
      reference: "REF-1",
      description: "Pago proveedor",
    }],
    [{
      id: "ledger",
      date: "2026-06-02",
      amount: 14_000,
      reference: "ref-1",
      description: "Pago proveedor",
    }],
  );
  assert.equal(discrepancy[0].status, "discrepancy");
  assert.equal(discrepancy[0].difference, 1_000);

  const unsupported = reconcileMovements(
    [{
      id: "bank",
      date: "2026-06-01",
      amount: 10_000,
      reference: "BANK-REF",
      description: "Pago cafetería",
    }],
    [{
      id: "ledger",
      date: "2026-06-20",
      amount: 10_000,
      reference: "LEDGER-REF",
      description: "Arriendo oficina",
    }],
  );
  assert.deepEqual(unsupported.map(result => result.status).sort(), ["pending", "unmatched"]);
});

test("requires corroborating evidence when references are reused", () => {
  const banks = [
    { id: "bank-1", date: "2026-01-01", amount: 1_000, reference: "GEN", description: "Pago farmacia" },
    { id: "bank-2", date: "2026-01-02", amount: 2_000, reference: "GEN", description: "Pago servicios" },
  ];
  const ledgers = [
    { id: "ledger-1", date: "2026-03-01", amount: 3_000, reference: "GEN", description: "Arriendo oficina" },
    { id: "ledger-2", date: "2026-03-20", amount: 4_000, reference: "GEN", description: "Comisión bancaria" },
  ];

  const results = reconcileMovements(banks, ledgers);
  assert.deepEqual(results.map(result => result.status).sort(), ["pending", "pending", "unmatched", "unmatched"]);
});

test("does not use missing descriptions as matching evidence", () => {
  const bank = csvToMovements("fecha,monto\n2026-01-01,1000", "BANCO");
  const ledger = csvToMovements("fecha,monto\n2026-01-20,1000", "CONTABLE");

  assert.deepEqual(
    reconcileMovements(bank, ledger).map(result => result.status).sort(),
    ["pending", "unmatched"],
  );
});

test("pairs reused references when date and description corroborate the discrepancy", () => {
  const results = reconcileMovements(
    [
      { id: "bank-difference", date: "2026-01-01", amount: 1_000, reference: "DUP", description: "Pago alquiler local" },
      { id: "bank-match", date: "2026-01-10", amount: 2_000, reference: "DUP", description: "Pago proveedor gas" },
    ],
    [
      { id: "ledger-difference", date: "2026-01-01", amount: 900, reference: "DUP", description: "Pago alquiler local" },
      { id: "ledger-match", date: "2026-01-10", amount: 2_000, reference: "DUP", description: "Pago proveedor gas" },
    ],
  );

  assert.deepEqual(
    results.filter(result => result.bank && result.ledger).map(result => [result.bank.id, result.ledger.id, result.status]).sort(),
    [
      ["bank-difference", "ledger-difference", "discrepancy"],
      ["bank-match", "ledger-match", "matched"],
    ],
  );
});
