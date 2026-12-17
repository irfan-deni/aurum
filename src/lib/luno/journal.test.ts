import assert from "node:assert/strict";
import { test } from "node:test";
import { buildJournal, compareBalances, type LunoRow } from "./journal.ts";

let index = 0;
const row = (
  kind: string,
  currency: string,
  delta: string,
  reference = `ref${index}`,
  extra: Partial<LunoRow> = {},
): LunoRow => ({
  lunoAccountId: currency,
  rowIndex: ++index,
  currency,
  at: new Date("2026-12-01T02:00:00Z"),
  kind,
  delta,
  reference,
  description: "",
  ...extra,
});
const build = (rows: LunoRow[], values: Record<string, string> = {}) =>
  buildJournal(rows, new Map(Object.entries(values)));
// The parts that matter, in a readable form.
const short = (rows: LunoRow[], values?: Record<string, string>) =>
  build(rows, values).entries.map(
    (e) =>
      `${e.type} ${e.quantity ?? "-"} ${e.asset ?? "RM"} for ${e.amount} fee ${e.fee}${e.external ? " external" : ""}`,
  );

test("RM in and out, with a fee", () => {
  assert.deepEqual(short([row("TRANSFER", "MYR", "1000")]), [
    "deposit - RM for 1000 fee 0",
  ]);
  assert.deepEqual(
    short([
      row("TRANSFER", "MYR", "-200", "w"),
      row("FEE", "MYR", "-1.5", "w"),
    ]),
    ["withdrawal - RM for 200 fee 1.5"],
  );
});

test("a purchase with its fee in RM", () => {
  assert.deepEqual(
    short([
      row("EXCHANGE", "MYR", "-500.125", "b"),
      row("EXCHANGE", "XBT", "0.0025", "b"),
      row("FEE", "MYR", "-3", "b"),
    ]),
    ["buy 0.0025 XBT for 500.125 fee 3"],
  );
});

test("a fee taken in the coin reduces the units received", () => {
  assert.deepEqual(
    short([
      row("FEE", "XBT", "-0.00001", "b"),
      row("EXCHANGE", "XBT", "0.0025", "b"),
      row("EXCHANGE", "MYR", "-500", "b"),
    ]),
    ["buy 0.00249 XBT for 500 fee 0"],
  );
});

test("a sale filled in two parts becomes one entry", () => {
  assert.deepEqual(
    short([
      row("EXCHANGE", "MYR", "100", "s"),
      row("EXCHANGE", "ETH", "-0.01", "s"),
      row("EXCHANGE", "MYR", "50", "s"),
      row("EXCHANGE", "ETH", "-0.005", "s"),
      row("FEE", "MYR", "-1", "s"),
    ]),
    ["sell 0.015 ETH for 150 fee 1"],
  );
});

test("interest in RM is income, and in a coin is free units", () => {
  assert.deepEqual(short([row("INTEREST", "MYR", "2.5")]), [
    "income - RM for 2.5 fee 0",
  ]);
  assert.deepEqual(short([row("INTEREST", "ETH", "0.00000012")]), [
    "buy 0.00000012 ETH for 0 fee 0 external",
  ]);
});

test("a fee alone reduces cash without counting as money taken out", () => {
  assert.deepEqual(short([row("FEE", "MYR", "-4")]), [
    "withdrawal - RM for 0 fee 4",
  ]);
});

test("moving between own accounts adds nothing", () => {
  const result = build([
    row("TRANSFER", "ETH", "-1", "m", { lunoAccountId: "spot" }),
    row("TRANSFER", "ETH", "1", "m", { lunoAccountId: "savings" }),
  ]);
  assert.deepEqual(result, { entries: [], checks: [] });
});

test("coins sent in or out wait for a value", () => {
  const rows = [
    row("TRANSFER", "XBT", "0.1", "in"),
    row("TRANSFER", "XBT", "-0.05", "out"),
    row("FEE", "XBT", "-0.0001", "out"),
  ];
  const { entries, checks } = build(rows);
  assert.equal(entries.length, 0);
  assert.deepEqual(build([...rows].reverse()).checks, checks);
  assert.deepEqual(
    checks.map((c) => [c.shape, c.moves[0].amount]),
    [
      ["in", "0.1"],
      ["out", "-0.0501"],
    ],
  );
  assert.deepEqual(short(rows, { in: "20000", out: "9000" }), [
    "buy 0.1 XBT for 20000 fee 0 external",
    "sell 0.0501 XBT for 9000 fee 0 external",
  ]);
});

test("a coin swapped for a coin becomes a sale and a purchase", () => {
  const rows = [
    row("EXCHANGE", "ETH", "2", "x"),
    row("EXCHANGE", "XBT", "-0.1", "x"),
  ];
  assert.equal(build(rows).checks[0].shape, "swap");
  assert.deepEqual(short(rows, { x: "19000" }), [
    "sell 0.1 XBT for 19000 fee 0",
    "buy 2 ETH for 19000 fee 0",
  ]);
});

test("unknown or odd groups are never guessed, even with a value", () => {
  const odd = [
    [row("BONUS", "MYR", "10", "a")],
    [row("EXCHANGE", "MYR", "-10", "a")],
    [row("INTEREST", "MYR", "-10", "a")],
    [row("EXCHANGE", "MYR", "-10", "a"), row("EXCHANGE", "XBT", "-1", "a")],
    [row("TRANSFER", "MYR", "-10", "a"), row("EXCHANGE", "XBT", "1", "a")],
  ];
  for (const rows of odd) {
    const { entries, checks } = build(rows, { a: "5" });
    assert.equal(entries.length, 0);
    assert.equal(checks[0].shape, "unsupported");
  }
});

test("rows without a reference stay separate", () => {
  const rows = [
    row("TRANSFER", "MYR", "5", ""),
    row("TRANSFER", "MYR", "6", ""),
  ];
  const { entries } = build(rows);
  assert.equal(new Set(entries.map((e) => e.ref)).size, 2);
});

test("the order of rows does not matter, and dates are Malaysian", () => {
  const rows = [
    row("EXCHANGE", "MYR", "-10", "b", {
      at: new Date("2026-12-01T17:00:00Z"),
    }),
    row("EXCHANGE", "XBT", "1", "b", { at: new Date("2026-12-01T17:00:01Z") }),
  ];
  assert.deepEqual(build(rows), build([...rows].reverse()));
  assert.equal(build(rows).entries[0].date, "2026-12-02");
});

test("balances are compared per asset across accounts", () => {
  const luno = [
    { asset: "MYR", balance: "100.004", reserved: "0" },
    { asset: "ETH", balance: "1", reserved: "0" },
    { asset: "ETH", balance: "0.5", reserved: "0" },
    { asset: "XBT", balance: "0.9", reserved: "0.1" },
  ];
  const same = { MYR: "100", ETH: "1.5", XBT: "1" };
  assert.deepEqual(compareBalances(luno, new Map(Object.entries(same))), []);
  const off = { MYR: "100", ETH: "1.4", XBT: "0.9", SOL: "3" };
  assert.deepEqual(compareBalances(luno, new Map(Object.entries(off))), [
    { asset: "ETH", luno: "1.5", aurum: "1.4" },
    { asset: "SOL", luno: "0", aurum: "3" },
  ]);
});
