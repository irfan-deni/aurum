import { Decimal as BaseDecimal } from "decimal.js";
import type { TransactionType } from "../wealth/options";

// Turns Luno's account rows into journal entries. A plain function, tested in
// journal.test.ts. Anything it does not clearly recognise becomes a check for
// the user, never a guess.

const Decimal = BaseDecimal.clone({ precision: 50 });
type Decimal = BaseDecimal;
const ZERO = new Decimal(0);
const RM = "MYR";
const QUANTITY_DECIMALS = 10;

export type LunoRow = {
  lunoAccountId: string;
  rowIndex: number;
  currency: string;
  at: Date;
  kind: string; // TRANSFER, EXCHANGE, FEE or INTEREST
  delta: string; // positive in, negative out
  reference: string; // shared by the rows of one transaction
  description: string;
};

export type ImportedEntry = {
  ref: string;
  type: TransactionType;
  asset: string | null; // a coin, or null for RM only
  date: string;
  at: Date;
  quantity: string | null;
  amount: string;
  fee: string;
  external: boolean;
};

export type LunoCheck = {
  reference: string;
  date: string;
  description: string;
  // "unsupported" cannot be settled by entering one value.
  shape: "in" | "out" | "swap" | "unsupported";
  moves: { asset: string; amount: string }[];
};

const malaysiaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kuala_Lumpur",
});

const groupKey = (row: LunoRow) =>
  row.reference || `row:${row.lunoAccountId}:${row.rowIndex}`;

// values: what the user said a checked transaction was worth, by reference.
export function buildJournal(rows: LunoRow[], values: Map<string, string>) {
  const groups = new Map<string, LunoRow[]>();
  for (const row of rows) {
    const key = groupKey(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }

  const entries: ImportedEntry[] = [];
  const checks: LunoCheck[] = [];

  for (const [reference, group] of groups) {
    const kinds = new Set<string>();
    const nets = new Map<string, Decimal>(); // coins include their fees
    let rm = ZERO;
    let rmFee = ZERO;
    for (const { kind, currency, delta } of group) {
      if (kind !== "FEE") kinds.add(kind);
      if (currency !== RM) {
        nets.set(currency, (nets.get(currency) ?? ZERO).plus(delta));
      } else if (kind === "FEE") rmFee = rmFee.minus(delta);
      else rm = rm.plus(delta);
    }
    // A fee paid back is simply more money.
    if (rmFee.isNegative()) {
      rm = rm.minus(rmFee);
      rmFee = ZERO;
    }

    const coins = [...nets]
      .map(([asset, net]) => ({
        asset,
        net: net.toDecimalPlaces(QUANTITY_DECIMALS),
      }))
      .filter(({ net }) => !net.isZero());

    // Money moved between the user's own Luno accounts changes nothing.
    if (coins.length === 0 && rm.isZero() && rmFee.isZero()) continue;

    const first = group.reduce((a, b) => (b.at < a.at ? b : a));
    const date = malaysiaDate.format(first.at);
    const kind = kinds.size === 1 ? [...kinds][0] : null;
    const add = (
      part: number,
      entry: Pick<ImportedEntry, "type"> & {
        coin?: { asset: string; net: Decimal };
        amount: Decimal | string | number;
        fee?: Decimal;
        external?: boolean;
      },
    ) =>
      entries.push({
        ref: `${reference}:${part}`,
        type: entry.type,
        asset: entry.coin?.asset ?? null,
        date,
        at: first.at,
        quantity: entry.coin ? entry.coin.net.abs().toFixed() : null,
        amount: new Decimal(entry.amount).abs().toFixed(),
        fee: (entry.fee ?? ZERO).toFixed(),
        external: entry.external ?? false,
      });

    const [coin] = coins;

    // RM only
    if (coins.length === 0) {
      // A fee on its own: nothing was taken out, the cash just shrank.
      if (rm.isZero()) {
        add(1, { type: "withdrawal", amount: 0, fee: rmFee });
        continue;
      }
      if (kind === "TRANSFER") {
        const type = rm.isPositive() ? "deposit" : "withdrawal";
        add(1, { type, amount: rm, fee: rmFee });
        continue;
      }
      if (kind === "INTEREST" && rm.isPositive()) {
        add(1, { type: "income", amount: rm, fee: rmFee });
        continue;
      }
    }

    // RM exchanged for one coin, in either direction
    if (
      coins.length === 1 &&
      kind === "EXCHANGE" &&
      !rm.isZero() &&
      rm.isPositive() !== coin.net.isPositive()
    ) {
      const type = coin.net.isPositive() ? "buy" : "sell";
      add(1, { type, coin, amount: rm, fee: rmFee });
      continue;
    }

    const onlyCoins = rm.isZero() && rmFee.isZero();

    // Rewards cost nothing, so their whole value is profit.
    if (
      coins.length === 1 &&
      onlyCoins &&
      kind === "INTEREST" &&
      coin.net.isPositive()
    ) {
      add(1, { type: "buy", coin, amount: 0, external: true });
      continue;
    }

    let shape: LunoCheck["shape"] = "unsupported";
    if (onlyCoins && coins.length === 1) {
      shape = coin.net.isPositive() ? "in" : "out";
    } else if (
      onlyCoins &&
      coins.length === 2 &&
      coins[0].net.isPositive() !== coins[1].net.isPositive()
    ) {
      shape = "swap";
    }

    const value = values.get(reference);
    if (value !== undefined && shape !== "unsupported") {
      if (shape === "swap") {
        // Selling one coin for RM and buying the other with it.
        const sold = coins.find((c) => c.net.isNegative());
        const bought = coins.find((c) => c.net.isPositive());
        add(1, { type: "sell", coin: sold, amount: value });
        add(2, { type: "buy", coin: bought, amount: value });
      } else {
        const type = shape === "in" ? "buy" : "sell";
        add(1, { type, coin, amount: value, external: true });
      }
      continue;
    }

    checks.push({
      reference,
      date,
      description: first.description,
      shape,
      moves: [
        ...(rm.isZero() ? [] : [{ asset: RM, amount: rm.toFixed() }]),
        ...coins.map(({ asset, net }) => ({ asset, amount: net.toFixed() })),
      ],
    });
  }
  // A fixed order, so the list does not move while it is being filled in.
  checks.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.reference.localeCompare(b.reference),
  );
  return { entries, checks };
}

export type LunoBalance = { asset: string; balance: string; reserved: string };

// Differences between Aurum's totals and Luno's own, one per asset.
export function compareBalances(
  luno: LunoBalance[],
  aurum: Map<string, string>, // RM and coins
) {
  const totals = new Map<string, { balance: Decimal; reserved: Decimal }>();
  for (const { asset, balance, reserved } of luno) {
    const total = totals.get(asset) ?? { balance: ZERO, reserved: ZERO };
    totals.set(asset, {
      balance: total.balance.plus(balance),
      reserved: total.reserved.plus(reserved),
    });
  }
  const assets = new Set([...totals.keys(), ...aurum.keys()]);
  return [...assets].flatMap((asset) => {
    const { balance, reserved } = totals.get(asset) ?? {
      balance: ZERO,
      reserved: ZERO,
    };
    const ours = new Decimal(aurum.get(asset) ?? 0);
    const tolerance = asset === RM ? "0.01" : "0.00000001";
    // Luno's documents are unclear on whether the balance includes money
    // reserved for open orders, so either reading counts as a match.
    const matches = [balance, balance.plus(reserved)].some((total) =>
      total.minus(ours).abs().lessThanOrEqualTo(tolerance),
    );
    return matches
      ? []
      : [{ asset, luno: balance.toFixed(), aurum: ours.toFixed() }];
  });
}
