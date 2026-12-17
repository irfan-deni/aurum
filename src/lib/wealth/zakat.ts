import { Decimal } from "decimal.js";
import type { ZakatRule } from "./options";

export const NISAB_GRAMS = 85;
const RATE = "0.025"; // for a lunar year
const LUNAR_YEAR_DAYS = 354;

export type ZakatItem = {
  id: string;
  name: string;
  value: string;
  rule: ZakatRule;
  amount: string | null; // used by the "amount" rule
};

export type NisabSource = "gold" | "official" | "auto";

export function nisabInRinggit(source: NisabSource, value: string) {
  return source === "official"
    ? new Decimal(value).toFixed(2)
    : new Decimal(value).times(NISAB_GRAMS).toFixed(2);
}

export function estimateZakat<Item extends ZakatItem>(
  items: Item[],
  nisab: string,
) {
  const lines = items.map((item) => {
    let counted = new Decimal(0);
    // An overdrawn balance is a missing entry, not a debt to deduct.
    if (item.rule === "full") counted = Decimal.max(0, item.value);
    if (item.rule === "amount") counted = new Decimal(item.amount ?? 0);
    return { ...item, counted: counted.toFixed(2) };
  });
  const total = lines.reduce((sum, l) => sum.plus(l.counted), new Decimal(0));
  const reached = total.greaterThanOrEqualTo(nisab);
  return {
    lines,
    total: total.toFixed(2),
    reached,
    zakat: reached ? total.times(RATE).toFixed(2) : "0.00",
    undecided: lines.filter((l) => l.rule === "undecided").length,
  };
}

// 354 days after the start. Lunar years can also have 355 days.
export function zakatDueDate(yearStart: string) {
  const day = new Date(`${yearStart}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + LUNAR_YEAR_DAYS);
  return day.toISOString().slice(0, 10);
}
