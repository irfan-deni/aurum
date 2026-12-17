import assert from "node:assert/strict";
import { test } from "node:test";
import {
  findOversold,
  splitByCategory,
  summarisePortfolio,
  type LedgerTransaction,
  type LedgerValuation,
} from "./portfolio.ts";

let clock = 0;
const tx = (
  type: LedgerTransaction["type"],
  date: string,
  amount: string,
  extra: Partial<LedgerTransaction> = {},
): LedgerTransaction => ({
  accountId: "acc",
  holdingId: type === "buy" || type === "sell" ? "h" : null,
  type,
  date,
  amount,
  quantity: null,
  fee: "0",
  external: false,
  createdAt: new Date(++clock * 1000),
  ...extra,
});
const price = (date: string, value: string): LedgerValuation => ({
  holdingId: "h",
  date,
  value,
  updatedAt: new Date(++clock * 1000),
});
const run = (
  tracking: "units" | "value",
  transactions: LedgerTransaction[],
  valuations: LedgerValuation[] = [],
) => {
  const result = summarisePortfolio({
    accountIds: ["acc"],
    holdings: [{ id: "h", accountId: "acc", tracking }],
    transactions,
    valuations,
  });
  return {
    ...result,
    h: result.holdings.get("h")!,
    cash: result.cash.get("acc"),
  };
};

test("average cost after a partial sale, with fees", () => {
  const r = run(
    "units",
    [
      tx("deposit", "2026-01-01", "5000"),
      tx("buy", "2026-01-02", "1000", { quantity: "10", fee: "10" }),
      tx("buy", "2026-01-03", "1500", { quantity: "10", fee: "10" }),
      tx("sell", "2026-01-04", "700", { quantity: "5", fee: "5" }),
    ],
    [price("2026-01-05", "150")],
  );
  assert.equal(r.h.quantity, "15");
  assert.equal(r.h.cost, "1890.00"); // 2520 x 15/20
  assert.equal(r.h.value, "2250.00");
  assert.equal(r.h.profit, "360.00");
  assert.equal(r.cash, "3175.00"); // 5000 - 1010 - 1510 + 695
  assert.equal(r.netWorth, "5425.00");
  assert.equal(r.profit, "425.00");
});

test("new money on a buy counts as put in and leaves cash alone", () => {
  const r = run("units", [
    tx("buy", "2026-01-01", "500", { quantity: "1", fee: "2", external: true }),
  ]);
  assert.equal(r.cash, "0.00");
  assert.equal(r.putIn, "502.00");
  assert.equal(r.h.value, "502.00"); // no price yet, so at cost
  assert.equal(r.h.latestValuation, null);
  assert.equal(r.profit, "0.00");
});

test("sale proceeds taken out count as money out", () => {
  const r = run("units", [
    tx("buy", "2026-01-01", "500", { quantity: "1", external: true }),
    tx("sell", "2026-02-01", "800", {
      quantity: "1",
      fee: "3",
      external: true,
    }),
  ]);
  assert.equal(r.takenOut, "797.00");
  assert.equal(r.h.value, "0.00");
  assert.equal(r.netWorth, "0.00");
  assert.equal(r.profit, "297.00");
});

test("small crypto amounts keep every decimal", () => {
  const r = run(
    "units",
    [
      tx("buy", "2026-01-01", "30", { quantity: "0.00012345", external: true }),
      tx("buy", "2026-01-02", "30", { quantity: "0.00000001", external: true }),
    ],
    [price("2026-01-03", "412345.67")],
  );
  assert.equal(r.h.quantity, "0.00012346");
  assert.equal(r.h.value, "50.91");
});

test("by value: later money in and out adjusts the typed total", () => {
  const r = run(
    "value",
    [
      tx("buy", "2026-01-01", "1000", { external: true }),
      tx("buy", "2026-03-01", "200", { external: true }),
      tx("sell", "2026-03-02", "50", { external: true }),
    ],
    [price("2026-02-01", "1080")],
  );
  assert.equal(r.h.value, "1230.00");
  assert.equal(r.profit, "80.00");
  assert.equal(r.h.profit, "80.00");
});

test("by value: a same-day entry counts only if typed after the valuation", () => {
  const before = tx("buy", "2026-02-01", "100", { external: true });
  const valuation = price("2026-02-01", "1080");
  const after = tx("buy", "2026-02-01", "100", { external: true });
  assert.equal(run("value", [before], [valuation]).h.value, "1080.00");
  assert.equal(run("value", [after], [valuation]).h.value, "1180.00");
});

test("the valuation with the latest date wins, in any order", () => {
  const buy = tx("buy", "2026-01-01", "10", { quantity: "1", external: true });
  const r = run(
    "units",
    [buy],
    [price("2026-03-01", "30"), price("2026-02-01", "20")],
  );
  assert.equal(r.h.value, "30.00");
});

test("deposit, withdrawal and income fees reduce profit", () => {
  const r = run("units", [
    tx("deposit", "2026-01-01", "1000", { fee: "1" }),
    tx("income", "2026-01-02", "50"),
    tx("withdrawal", "2026-01-03", "100", { fee: "2" }),
  ]);
  assert.equal(r.cash, "947.00");
  assert.equal(r.profit, "47.00");
});

test("overselling is found on the date it happens", () => {
  const buy = tx("buy", "2026-01-10", "10", { quantity: "5" });
  const ok = tx("sell", "2026-01-10", "10", { quantity: "5" });
  assert.equal(findOversold([ok, buy]), null); // same day, typed in reverse
  // Enough units in total, but not yet on that date.
  const early = tx("sell", "2026-01-05", "10", { quantity: "1" });
  assert.equal(findOversold([buy, early]), "2026-01-05");
  assert.equal(findOversold([early]), "2026-01-05");
});

test("selling everything in thirds leaves no cost behind", () => {
  const r = run("units", [
    tx("buy", "2026-01-01", "100", { quantity: "3" }),
    tx("sell", "2026-01-02", "40", { quantity: "1" }),
    tx("sell", "2026-01-03", "40", { quantity: "1" }),
    tx("sell", "2026-01-04", "40", { quantity: "1" }),
  ]);
  assert.equal(r.h.cost, "0.00");
  assert.equal(r.h.quantity, "0");
});

test("split by category is ranked and skips empty or negative parts", () => {
  const split = splitByCategory([
    { name: "cash", value: "-5" },
    { name: "gold", value: "100" },
    { name: "crypto", value: "300" },
    { name: "gold", value: "100" },
    { name: "other", value: "0" },
  ]);
  assert.deepEqual(split, [
    { name: "crypto", value: "300.00", percent: 60 },
    { name: "gold", value: "200.00", percent: 40 },
  ]);
  assert.deepEqual(splitByCategory([]), []);
});
