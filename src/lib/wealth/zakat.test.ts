import assert from "node:assert/strict";
import { test } from "node:test";
import {
  estimateZakat,
  nisabInRinggit,
  zakatDueDate,
  type ZakatItem,
} from "./zakat.ts";

const item = (
  value: string,
  rule: ZakatItem["rule"] = "full",
  amount: string | null = null,
): ZakatItem => ({ id: value + rule, name: "x", value, rule, amount });

test("nisab from a gold price, or as published", () => {
  assert.equal(nisabInRinggit("gold", "500.55"), "42546.75");
  assert.equal(nisabInRinggit("official", "40000"), "40000.00");
});

test("zakat just below, at and above nisab", () => {
  assert.equal(estimateZakat([item("39999.99")], "40000").zakat, "0.00");
  assert.equal(estimateZakat([item("39999.99")], "40000").reached, false);
  assert.equal(estimateZakat([item("40000")], "40000").zakat, "1000.00");
  assert.equal(estimateZakat([item("40001")], "40000").zakat, "1000.03");
});

test("each rule counts what it says", () => {
  const r = estimateZakat(
    [
      item("1000"),
      item("1000", "none"),
      item("1000", "amount", "250.50"),
      item("1000", "undecided"),
      item("-20"),
    ],
    "100",
  );
  assert.equal(r.total, "1250.50");
  assert.equal(r.undecided, 1);
  assert.deepEqual(
    r.lines.map((l) => l.counted),
    ["1000.00", "0.00", "250.50", "0.00", "0.00"],
  );
});

test("due date is 354 days later, across a leap day", () => {
  assert.equal(zakatDueDate("2026-01-01"), "2026-12-21");
  assert.equal(zakatDueDate("2028-01-01"), "2028-12-20");
});
