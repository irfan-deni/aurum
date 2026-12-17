import "server-only";

import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  holdings,
  lunoConnections,
  transactions,
  valuations,
  wealthAccounts,
  zakatSettings,
} from "@/db/schema";
import { requireUser } from "@/lib/auth/require-user";
import { GOLD, sourceUnit, unitMatches } from "@/lib/prices/sources";
import { daysBetween, formatDate, todayInMalaysia } from "@/lib/format";
import { compareBalances } from "@/lib/luno/journal";
import type {
  HoldingEditInput,
  HoldingInput,
  TransactionInput,
  ZakatInput,
} from "@/lib/wealth/input";
import { getMarketPrices } from "./prices";
import type { Platform } from "@/lib/wealth/options";
import { findOversold, summarisePortfolio } from "@/lib/wealth/portfolio";

// Every function starts with requireUser() and filters by that user's id. Ids
// from the browser are never trusted on their own.

const OLD_PRICE_DAYS = 30;
// Bank Negara publishes on working days, so a weekend is not a fault.
const OLD_AUTOMATIC_DAYS = 3;
const PER_PAGE = 20;
const SYNC_EVERY_MS = 60 * 60 * 1000;

// A problem the person can fix, shown next to the given form field.
export type Problem = { field: string; message: string };
const problem = (field: string, message: string): Problem => ({
  field,
  message,
});

const ledgerColumns = {
  accountId: transactions.accountId,
  holdingId: transactions.holdingId,
  type: transactions.type,
  date: transactions.date,
  quantity: transactions.quantity,
  amount: transactions.amount,
  fee: transactions.fee,
  external: transactions.external,
  createdAt: transactions.createdAt,
};

export async function getPortfolio() {
  const { id: userId } = await requireUser();
  const [accountRows, holdingRows, transactionRows, valuationRows, [luno]] =
    await db.batch([
      db
        .select()
        .from(wealthAccounts)
        .where(eq(wealthAccounts.userId, userId))
        .orderBy(asc(wealthAccounts.createdAt), asc(wealthAccounts.id)),
      db
        .select()
        .from(holdings)
        .where(eq(holdings.userId, userId))
        .orderBy(asc(holdings.createdAt), asc(holdings.id)),
      db
        .select(ledgerColumns)
        .from(transactions)
        .where(eq(transactions.userId, userId)),
      // Only the newest valuation of each holding matters.
      db
        .selectDistinctOn([valuations.holdingId], {
          holdingId: valuations.holdingId,
          date: valuations.date,
          value: valuations.value,
          updatedAt: valuations.updatedAt,
        })
        .from(valuations)
        .where(eq(valuations.userId, userId))
        .orderBy(valuations.holdingId, desc(valuations.date)),
      // Never the key itself.
      db
        .select({
          accountId: lunoConnections.accountId,
          attemptedAt: lunoConnections.attemptedAt,
          syncedAt: lunoConnections.syncedAt,
          problem: lunoConnections.problem,
          needsRebuild: lunoConnections.needsRebuild,
          toCheck: lunoConnections.toCheck,
          balances: lunoConnections.balances,
        })
        .from(lunoConnections)
        .where(eq(lunoConnections.userId, userId)),
    ]);

  // Only wait for the price services when something depends on them.
  const market = holdingRows.some((h) => h.priceSource)
    ? await getMarketPrices()
    : new Map<string, never>();
  const automatic = new Map(
    holdingRows.flatMap((h) => {
      const row = h.priceSource ? market.get(h.priceSource) : undefined;
      return row
        ? [
            [
              h.id,
              {
                holdingId: h.id,
                date: row.date,
                value: row.price,
                updatedAt: row.updatedAt,
              },
            ] as const,
          ]
        : [];
    }),
  );

  const summary = summarisePortfolio({
    accountIds: accountRows.map((a) => a.id),
    holdings: holdingRows,
    transactions: transactionRows,
    // An automatic price replaces typed ones.
    valuations: [
      ...valuationRows.filter((v) => !automatic.has(v.holdingId)),
      ...automatic.values(),
    ],
  });
  const today = todayInMalaysia();

  const lunoStatus = luno && {
    syncedAt: luno.syncedAt,
    problem: luno.problem,
    toCheck: luno.toCheck,
    isDue:
      !luno.attemptedAt ||
      Date.now() - luno.attemptedAt.getTime() > SYNC_EVERY_MS,
    differences:
      luno.syncedAt && !luno.needsRebuild
        ? compareBalances(
            luno.balances,
            new Map([
              ["MYR", summary.cash.get(luno.accountId) ?? "0"],
              ...holdingRows
                .filter((h) => h.accountId === luno.accountId && h.lunoAsset)
                .map(
                  (h) =>
                    [
                      h.lunoAsset!,
                      summary.holdings.get(h.id)!.quantity,
                    ] as const,
                ),
            ]),
          )
        : [],
  };

  return {
    netWorth: summary.netWorth,
    putIn: summary.putIn,
    takenOut: summary.takenOut,
    profit: summary.profit,
    hasTransactions: transactionRows.length > 0,
    accounts: accountRows.map((account) => ({
      id: account.id,
      name: account.name,
      platform: account.platform,
      // Set when Luno sync fills in this platform.
      luno: luno?.accountId === account.id ? lunoStatus : null,
      cash: summary.cash.get(account.id) ?? "0.00",
      holdings: holdingRows
        .filter((h) => h.accountId === account.id)
        .map((h) => {
          const worked = summary.holdings.get(h.id)!;
          const priced = worked.latestValuation;
          const isAutomatic = automatic.has(h.id);
          return {
            id: h.id,
            name: h.name,
            category: h.category,
            tracking: h.tracking,
            unitLabel: h.unitLabel,
            zakatRule: h.zakatRule,
            zakatAmount: h.zakatAmount,
            priceSource: h.priceSource,
            isAutomatic,
            ...worked,
            isOld: priced
              ? daysBetween(priced.date, today) >
                (isAutomatic ? OLD_AUTOMATIC_DAYS : OLD_PRICE_DAYS)
              : false,
          };
        }),
    })),
  };
}
export type Portfolio = Awaited<ReturnType<typeof getPortfolio>>;
export type PortfolioAccount = Portfolio["accounts"][number];
export type LunoStatus = NonNullable<PortfolioAccount["luno"]>;
export type PortfolioHolding = PortfolioAccount["holdings"][number];

// Platforms and holdings

async function ownAccount(userId: string, accountId: string) {
  const [row] = await db
    .select({ id: wealthAccounts.id })
    .from(wealthAccounts)
    .where(
      and(eq(wealthAccounts.id, accountId), eq(wealthAccounts.userId, userId)),
    );
  return row;
}

// Platforms filled in by Luno sync cannot be changed by hand, or the next sync
// and the balance check would disagree with them.
async function isSynced(accountId: string) {
  const [row] = await db
    .select({ id: lunoConnections.id })
    .from(lunoConnections)
    .where(eq(lunoConnections.accountId, accountId));
  return Boolean(row);
}
const SYNCED =
  "Luno sync fills in this platform, so it cannot be changed here.";

async function ownHolding(userId: string, holdingId: string) {
  const [row] = await db
    .select()
    .from(holdings)
    .where(and(eq(holdings.id, holdingId), eq(holdings.userId, userId)));
  return row;
}

export async function getHolding(holdingId: string) {
  const { id: userId } = await requireUser();
  return (await ownHolding(userId, holdingId)) ?? null;
}

export async function createWealthAccount(values: {
  name: string;
  platform: Platform;
}) {
  const { id: userId } = await requireUser();
  await db.insert(wealthAccounts).values({ ...values, userId });
}

export async function deleteWealthAccount(
  accountId: string,
): Promise<Problem | undefined> {
  const { id: userId } = await requireUser();
  if (!(await ownAccount(userId, accountId))) return;
  if (await isSynced(accountId)) {
    return problem("form", "Disconnect Luno first.");
  }
  const [[held], [entries]] = await db.batch([
    db
      .select({ n: count() })
      .from(holdings)
      .where(eq(holdings.accountId, accountId)),
    db
      .select({ n: count() })
      .from(transactions)
      .where(eq(transactions.accountId, accountId)),
  ]);
  if (held.n > 0 || entries.n > 0) {
    return problem(
      "form",
      "Delete its holdings and journal entries first, then try again.",
    );
  }
  await db
    .delete(wealthAccounts)
    .where(
      and(eq(wealthAccounts.id, accountId), eq(wealthAccounts.userId, userId)),
    );
}

// Checks an automatic price, and fills in the unit it is for.
async function checkPriceSource(
  source: string | null,
  unitLabel: string | null,
): Promise<{ problem: Problem } | { unitLabel: string | null }> {
  if (!source) return { unitLabel };
  if (!(await getMarketPrices()).has(source)) {
    return { problem: problem("priceSource", "Choose a price from the list.") };
  }
  if (!unitMatches(source, unitLabel)) {
    return {
      problem: problem(
        "priceSource",
        `This price is for 1 ${sourceUnit(source)}, but the holding is measured in ${unitLabel}.`,
      ),
    };
  }
  return { unitLabel: unitLabel ?? sourceUnit(source) };
}

export async function createHolding(
  values: HoldingInput,
): Promise<Problem | undefined> {
  const { id: userId } = await requireUser();
  if (!(await ownAccount(userId, values.accountId))) {
    return problem("accountId", "Choose a platform.");
  }
  if (await isSynced(values.accountId)) return problem("accountId", SYNCED);
  const isUnits = values.tracking === "units";
  const priceSource = isUnits ? values.priceSource : null;
  const checked = await checkPriceSource(
    priceSource,
    isUnits ? values.unitLabel : null,
  );
  if ("problem" in checked) return checked.problem;
  await db
    .insert(holdings)
    .values({ ...values, priceSource, unitLabel: checked.unitLabel, userId });
}

export async function updateHolding(
  holdingId: string,
  values: HoldingEditInput,
): Promise<Problem | undefined> {
  const { id: userId } = await requireUser();
  const holding = await ownHolding(userId, holdingId);
  if (!holding) return problem("form", "This holding no longer exists.");
  const priceSource = holding.tracking === "units" ? values.priceSource : null;
  const checked = await checkPriceSource(priceSource, holding.unitLabel);
  if ("problem" in checked) return checked.problem;
  await db
    .update(holdings)
    .set({ ...values, priceSource, unitLabel: checked.unitLabel })
    .where(and(eq(holdings.id, holdingId), eq(holdings.userId, userId)));
}

export async function deleteHolding(
  holdingId: string,
): Promise<Problem | undefined> {
  const { id: userId } = await requireUser();
  if (!(await ownHolding(userId, holdingId))) return;
  const [entries] = await db
    .select({ n: count() })
    .from(transactions)
    .where(eq(transactions.holdingId, holdingId));
  if (entries.n > 0) {
    return problem("form", "Delete its journal entries first, then try again.");
  }
  // Its typed prices go with it.
  await db
    .delete(holdings)
    .where(and(eq(holdings.id, holdingId), eq(holdings.userId, userId)));
}

export async function saveValuations(
  date: string,
  values: { holdingId: string; value: string }[],
) {
  const { id: userId } = await requireUser();
  if (values.length === 0) return;
  const owned = await db
    .select({ id: holdings.id })
    .from(holdings)
    .where(
      and(
        eq(holdings.userId, userId),
        inArray(
          holdings.id,
          values.map((v) => v.holdingId),
        ),
      ),
    );
  const ownedIds = new Set(owned.map((h) => h.id));
  const rows = values
    .filter((v) => ownedIds.has(v.holdingId))
    .map((v) => ({ ...v, userId, date }));
  if (rows.length === 0) return;
  // Typing a second price for the same day corrects the first.
  await db
    .insert(valuations)
    .values(rows)
    .onConflictDoUpdate({
      target: [valuations.holdingId, valuations.date],
      set: { value: sql`excluded.value`, updatedAt: sql`now()` },
    });
}

// Journal

export async function listTransactions(filter: {
  account?: string;
  page: number;
}) {
  const { id: userId } = await requireUser();
  const where = and(
    eq(transactions.userId, userId),
    filter.account ? eq(transactions.accountId, filter.account) : undefined,
  );
  const [rows, [total], accounts] = await db.batch([
    db
      .select({
        id: transactions.id,
        type: transactions.type,
        date: transactions.date,
        quantity: transactions.quantity,
        amount: transactions.amount,
        fee: transactions.fee,
        external: transactions.external,
        source: transactions.source,
        notes: transactions.notes,
        accountName: wealthAccounts.name,
        holdingName: holdings.name,
        unitLabel: holdings.unitLabel,
      })
      .from(transactions)
      .innerJoin(wealthAccounts, eq(transactions.accountId, wealthAccounts.id))
      .leftJoin(holdings, eq(transactions.holdingId, holdings.id))
      .where(where)
      .orderBy(desc(transactions.date), desc(transactions.createdAt))
      .limit(PER_PAGE)
      .offset((filter.page - 1) * PER_PAGE),
    db.select({ n: count() }).from(transactions).where(where),
    db
      .select({ id: wealthAccounts.id, name: wealthAccounts.name })
      .from(wealthAccounts)
      .where(eq(wealthAccounts.userId, userId))
      .orderBy(asc(wealthAccounts.createdAt)),
  ]);
  return {
    rows,
    accounts,
    pageCount: Math.max(1, Math.ceil(total.n / PER_PAGE)),
  };
}
export type JournalRow = Awaited<
  ReturnType<typeof listTransactions>
>["rows"][number];

export async function getTransaction(transactionId: string) {
  const { id: userId } = await requireUser();
  const [row] = await db
    .select()
    .from(transactions)
    .where(
      and(eq(transactions.id, transactionId), eq(transactions.userId, userId)),
    );
  if (!row) return null;
  return { ...row, isLocked: await isSynced(row.accountId) };
}

// Notes can be added to imported entries too.
export async function saveNotes(transactionId: string, notes: string | null) {
  const { id: userId } = await requireUser();
  await db
    .update(transactions)
    .set({ notes })
    .where(
      and(eq(transactions.id, transactionId), eq(transactions.userId, userId)),
    );
}

// The journal of one holding, optionally without one entry.
function holdingLedger(holdingId: string, exceptId?: string) {
  return db
    .select(ledgerColumns)
    .from(transactions)
    .where(
      and(
        eq(transactions.holdingId, holdingId),
        exceptId ? sql`${transactions.id} <> ${exceptId}` : undefined,
      ),
    );
}

const oversoldMessage = (date: string) =>
  `This would mean selling more than you held on ${formatDate(date)}. Check the quantity and date, or add the missing purchase first.`;

// Adds an entry, or changes an existing one when given its id.
export async function saveTransaction(
  { targetId, ...values }: TransactionInput,
  transactionId?: string,
): Promise<Problem | undefined> {
  const { id: userId } = await requireUser();
  const existing = transactionId
    ? await getTransaction(transactionId)
    : undefined;
  if (existing === null) {
    return problem("form", "This entry no longer exists.");
  }
  if (existing && (await isSynced(existing.accountId))) {
    return problem("form", SYNCED);
  }

  const isTrade = values.type === "buy" || values.type === "sell";
  let accountId = targetId;
  let holdingId: string | null = null;
  let quantity: string | null = null;

  if (isTrade) {
    const holding = await ownHolding(userId, targetId);
    if (!holding) return problem("holdingId", "Choose a holding.");
    accountId = holding.accountId;
    holdingId = holding.id;

    if (holding.tracking === "units") {
      if (!values.quantity) return problem("quantity", "Enter the quantity.");
      quantity = values.quantity;
      const others = await holdingLedger(holding.id, transactionId);
      const oversoldOn = findOversold([
        ...others,
        {
          ...values,
          accountId,
          holdingId,
          quantity,
          createdAt: existing?.createdAt ?? new Date(),
        },
      ]);
      if (oversoldOn) return problem("quantity", oversoldMessage(oversoldOn));
    }
  } else if (!(await ownAccount(userId, targetId))) {
    return problem("accountId", "Choose a platform.");
  }

  if (await isSynced(accountId)) {
    return problem(isTrade ? "holdingId" : "accountId", SYNCED);
  }

  // Moving an entry off a holding must not leave that one oversold either.
  if (existing?.holdingId && existing.holdingId !== holdingId) {
    const left = await holdingLedger(existing.holdingId, transactionId);
    const oversoldOn = findOversold(left);
    if (oversoldOn) return problem("form", oversoldMessage(oversoldOn));
  }

  const row = { ...values, userId, accountId, holdingId, quantity };
  if (existing) {
    await db
      .update(transactions)
      .set(row)
      .where(
        and(eq(transactions.id, existing.id), eq(transactions.userId, userId)),
      );
  } else {
    await db.insert(transactions).values(row);
  }
}

export async function deleteTransaction(
  transactionId: string,
): Promise<Problem | undefined> {
  const { id: userId } = await requireUser();
  const existing = await getTransaction(transactionId);
  if (!existing) return;
  if (await isSynced(existing.accountId)) return problem("form", SYNCED);
  if (existing.holdingId) {
    const left = await holdingLedger(existing.holdingId, existing.id);
    if (findOversold(left)) {
      return problem(
        "form",
        "Later sales depend on this purchase. Delete or change those sales first.",
      );
    }
  }
  await db
    .delete(transactions)
    .where(
      and(eq(transactions.id, existing.id), eq(transactions.userId, userId)),
    );
}

// Zakat

export async function getZakatSettings() {
  const { id: userId } = await requireUser();
  const [row] = await db
    .select()
    .from(zakatSettings)
    .where(eq(zakatSettings.userId, userId));
  if (row?.nisabSource === "auto") {
    const gold = (await getMarketPrices()).get(GOLD);
    if (gold) return { ...row, nisabValue: gold.price, nisabDate: gold.date };
  }
  return row ?? null;
}

export async function saveZakatSettings(
  input: ZakatInput,
): Promise<Problem | undefined> {
  const { id: userId } = await requireUser();
  let values;
  if (input.nisabSource === "auto") {
    const gold = (await getMarketPrices()).get(GOLD);
    if (!gold) {
      return problem(
        "form",
        "Bank Negara's price is not available right now. Enter a figure instead, or try again later.",
      );
    }
    values = { ...input, nisabValue: gold.price, nisabDate: gold.date };
  } else {
    values = input;
  }
  await db
    .insert(zakatSettings)
    .values({ ...values, userId })
    .onConflictDoUpdate({ target: zakatSettings.userId, set: values });
}
