import { Decimal as BaseDecimal } from "decimal.js";
import type { Tracking, TransactionType } from "./options";

// Works out holdings, cash and profit from the journal. Plain functions with no
// database or page code, so they can be tested directly (portfolio.test.ts).

const Decimal = BaseDecimal.clone({ precision: 50 });
type Decimal = BaseDecimal;
const ZERO = new Decimal(0);

export type LedgerTransaction = {
  accountId: string;
  holdingId: string | null;
  type: TransactionType;
  date: string; // YYYY-MM-DD, so plain comparison sorts correctly
  quantity: string | null;
  amount: string;
  fee: string;
  external: boolean;
  createdAt: Date;
};
export type LedgerHolding = {
  id: string;
  accountId: string;
  tracking: Tracking;
};
export type LedgerValuation = {
  holdingId: string;
  date: string;
  value: string;
  updatedAt: Date;
};

// Within a day, money comes in before it goes out, so the order in which
// same-day entries were typed does not matter.
const DAY_ORDER: Record<TransactionType, number> = {
  deposit: 0,
  income: 0,
  buy: 1,
  sell: 2,
  withdrawal: 3,
};

function inOrder(transactions: LedgerTransaction[]) {
  return [...transactions].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      DAY_ORDER[a.type] - DAY_ORDER[b.type] ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );
}

// The first date on which more units were sold than held, or null if none.
export function findOversold(transactions: LedgerTransaction[]) {
  let held = ZERO;
  for (const { type, quantity, date } of inOrder(transactions)) {
    if (type === "buy") held = held.plus(quantity ?? 0);
    if (type === "sell") held = held.minus(quantity ?? 0);
    if (held.isNegative()) return date;
  }
  return null;
}

function valueHolding(
  holding: LedgerHolding,
  transactions: LedgerTransaction[],
  valuation: LedgerValuation | undefined,
) {
  let quantity = ZERO;
  let cost = ZERO; // what the units still held cost, including fees
  let moved = ZERO; // by value: money in or out since the last valuation

  for (const t of inOrder(transactions)) {
    if (t.type !== "buy" && t.type !== "sell") continue;
    const units = new Decimal(t.quantity ?? 0);
    const amount = new Decimal(t.amount);

    if (t.type === "buy") {
      quantity = quantity.plus(units);
      cost = cost.plus(amount).plus(t.fee);
    } else if (holding.tracking === "value") {
      cost = cost.minus(amount).plus(t.fee);
    } else if (quantity.isPositive() && !quantity.isZero()) {
      // Average cost: selling a third of the units removes a third of the cost.
      cost = cost.minus(cost.times(units).div(quantity));
      quantity = quantity.minus(units);
      if (quantity.isZero()) cost = ZERO;
    }

    const afterValuation =
      !valuation ||
      t.date > valuation.date ||
      (t.date === valuation.date && t.createdAt > valuation.updatedAt);
    if (afterValuation) {
      moved = t.type === "buy" ? moved.plus(amount) : moved.minus(amount);
    }
  }

  let value: Decimal;
  if (holding.tracking === "value") {
    value = Decimal.max(0, moved.plus(valuation?.value ?? 0));
  } else {
    // Without a price, assume it is still worth what it cost.
    value = valuation ? quantity.times(valuation.value) : cost;
  }
  value = value.toDecimalPlaces(2);
  cost = cost.toDecimalPlaces(2);

  return { quantity, cost, value, profit: value.minus(cost) };
}

export function summarisePortfolio({
  accountIds,
  holdings,
  transactions,
  valuations,
}: {
  accountIds: string[];
  holdings: LedgerHolding[];
  transactions: LedgerTransaction[];
  valuations: LedgerValuation[]; // any order; the latest date is used
}) {
  const cash = new Map(accountIds.map((id) => [id, ZERO]));
  let putIn = ZERO;
  let takenOut = ZERO;

  for (const t of transactions) {
    const amount = new Decimal(t.amount);
    const plusFee = amount.plus(t.fee);
    const lessFee = amount.minus(t.fee);
    let change = ZERO;

    switch (t.type) {
      case "deposit":
        putIn = putIn.plus(amount);
        change = lessFee;
        break;
      case "withdrawal":
        takenOut = takenOut.plus(amount);
        change = plusFee.negated();
        break;
      case "income":
        change = lessFee;
        break;
      case "buy":
        if (t.external) putIn = putIn.plus(plusFee);
        else change = plusFee.negated();
        break;
      case "sell":
        if (t.external) takenOut = takenOut.plus(lessFee);
        else change = lessFee;
        break;
    }
    cash.set(t.accountId, (cash.get(t.accountId) ?? ZERO).plus(change));
  }

  const latest = new Map<string, LedgerValuation>();
  for (const v of valuations) {
    const known = latest.get(v.holdingId);
    if (!known || v.date > known.date) latest.set(v.holdingId, v);
  }

  let netWorth = [...cash.values()].reduce((sum, c) => sum.plus(c), ZERO);
  const summaries = new Map(
    holdings.map((holding) => {
      const valuation = latest.get(holding.id);
      const result = valueHolding(
        holding,
        transactions.filter((t) => t.holdingId === holding.id),
        valuation,
      );
      netWorth = netWorth.plus(result.value);
      return [
        holding.id,
        {
          quantity: result.quantity.toFixed(),
          cost: result.cost.toFixed(2),
          value: result.value.toFixed(2),
          profit: result.profit.toFixed(2),
          // Null means no price has been entered yet.
          latestValuation: valuation
            ? { date: valuation.date, value: valuation.value }
            : null,
        },
      ] as const;
    }),
  );

  return {
    holdings: summaries,
    cash: new Map([...cash].map(([id, c]) => [id, c.toFixed(2)])),
    netWorth: netWorth.toFixed(2),
    putIn: putIn.toFixed(2),
    takenOut: takenOut.toFixed(2),
    profit: netWorth.minus(putIn).plus(takenOut).toFixed(2),
  };
}

// Shares of a total, largest first. Empty and negative parts are left out.
export function splitByCategory<Name extends string>(
  parts: { name: Name; value: string }[],
) {
  const totals = new Map<Name, Decimal>();
  for (const { name, value } of parts) {
    totals.set(name, (totals.get(name) ?? ZERO).plus(value));
  }
  const positive = [...totals].filter(([, v]) => v.greaterThan(0));
  const whole = positive.reduce((sum, [, v]) => sum.plus(v), ZERO);
  return positive
    .sort(([, a], [, b]) => b.comparedTo(a))
    .map(([name, v]) => ({
      name,
      value: v.toFixed(2),
      percent: v.div(whole).times(100).toDecimalPlaces(1).toNumber(),
    }));
}
