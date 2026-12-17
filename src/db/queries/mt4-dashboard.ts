import "server-only";

import { and, asc, count, desc, eq, gte, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  accountSnapshots,
  closedTrades,
  openPositions,
  tradingAccounts,
} from "@/db/schema";
import { requireUser } from "@/lib/auth/require-user";
import type { DashboardParams, Range } from "@/lib/mt4/dashboard-params";

const TRADES_PER_PAGE = 10;

// Keep one reading per bucket, so the chart stays light however often the EA
// reports. These are fixed literals, never user input, so sql.raw is safe.
const WINDOWS: Record<Range, { length: string; bucket: string }> = {
  "7d": { length: "7 days", bucket: "1 hour" },
  "30d": { length: "30 days", bucket: "4 hours" },
  "90d": { length: "90 days", bucket: "1 day" },
};

// What a trade really made or cost, once swap and commission are counted.
const netProfit = (table: {
  profit: PgColumn;
  swap: PgColumn;
  commission: PgColumn;
}) => sql<string>`${table.profit} + ${table.swap} + ${table.commission}`;

export async function getDashboard({
  account: id,
  range,
  page,
}: DashboardParams) {
  const user = await requireUser();

  const accounts = await db
    .select({
      id: tradingAccounts.id,
      label: tradingAccounts.label,
      broker: tradingAccounts.broker,
      currency: tradingAccounts.currency,
      mode: tradingAccounts.mode,
    })
    .from(tradingAccounts)
    .where(eq(tradingAccounts.userId, user.id))
    .orderBy(asc(tradingAccounts.createdAt), asc(tradingAccounts.id));

  const account = accounts.find((a) => a.id === id) ?? accounts[0];
  if (!account) return null;

  const { length, bucket } = WINDOWS[range];
  const windowStart = sql`now() - ${sql.raw(`interval '${length}'`)}`;
  // Buckets start at midnight in Malaysia.
  const bucketStart = sql`date_bin(${sql.raw(`interval '${bucket}'`)}, ${accountSnapshots.capturedAt}, timestamptz '2000-01-01 00:00:00+08')`;
  const tradesInWindow = and(
    eq(closedTrades.accountId, account.id),
    gte(closedTrades.closedAt, windowStart),
  );

  // One batch is one transaction, so positions always match the reading.
  const [[latest], positions, points, [totals], trades] = await db.batch([
    db
      .select({
        balance: accountSnapshots.balance,
        equity: accountSnapshots.equity,
        margin: accountSnapshots.margin,
        freeMargin: accountSnapshots.freeMargin,
        capturedAt: accountSnapshots.capturedAt,
        // Includes any broker credit, because MT4 counts credit in equity.
        floatingProfit: sql<string>`${accountSnapshots.equity} - ${accountSnapshots.balance}`,
        // Null when no margin is in use.
        marginLevel: sql<
          string | null
        >`round(${accountSnapshots.equity} / nullif(${accountSnapshots.margin}, 0) * 100, 2)`,
        // Two missed readings, plus two minutes for slow connections.
        isOverdue: sql<boolean>`now() > ${accountSnapshots.capturedAt} + make_interval(secs => ${accountSnapshots.nextReadingSeconds} * 2 + 120)`,
      })
      .from(accountSnapshots)
      .where(eq(accountSnapshots.accountId, account.id))
      .orderBy(desc(accountSnapshots.capturedAt))
      .limit(1),
    db
      .select({
        ticket: openPositions.ticket,
        symbol: openPositions.symbol,
        side: openPositions.side,
        lots: openPositions.lots,
        openPrice: openPositions.openPrice,
        currentPrice: openPositions.currentPrice,
        stopLoss: openPositions.stopLoss,
        takeProfit: openPositions.takeProfit,
        openedAt: openPositions.openedAt,
        netProfit: netProfit(openPositions),
      })
      .from(openPositions)
      .where(
        and(
          eq(openPositions.accountId, account.id),
          eq(
            openPositions.capturedAt,
            sql`(select max(captured_at) from account_snapshots where account_id = ${account.id})`,
          ),
        ),
      )
      .orderBy(desc(openPositions.openedAt), desc(openPositions.ticket)),
    db
      .selectDistinctOn([bucketStart], {
        capturedAt: accountSnapshots.capturedAt,
        equity: accountSnapshots.equity,
        balance: accountSnapshots.balance,
      })
      .from(accountSnapshots)
      .where(
        and(
          eq(accountSnapshots.accountId, account.id),
          gte(accountSnapshots.capturedAt, windowStart),
        ),
      )
      .orderBy(bucketStart, desc(accountSnapshots.capturedAt)),
    db
      .select({
        trades: count(),
        realisedProfit: sql<string>`coalesce(sum(${netProfit(closedTrades)}), 0)`,
      })
      .from(closedTrades)
      .where(tradesInWindow),
    db
      .select({
        ticket: closedTrades.ticket,
        symbol: closedTrades.symbol,
        side: closedTrades.side,
        lots: closedTrades.lots,
        openPrice: closedTrades.openPrice,
        closePrice: closedTrades.closePrice,
        closedAt: closedTrades.closedAt,
        netProfit: netProfit(closedTrades),
      })
      .from(closedTrades)
      .where(tradesInWindow)
      .orderBy(desc(closedTrades.closedAt), desc(closedTrades.ticket))
      .limit(TRADES_PER_PAGE)
      .offset((page - 1) * TRADES_PER_PAGE),
  ]);

  return {
    accounts,
    account,
    latest: latest ?? null,
    positions,
    points,
    trades,
    realisedProfit: totals.realisedProfit,
    tradeCount: totals.trades,
    pageCount: Math.max(1, Math.ceil(totals.trades / TRADES_PER_PAGE)),
  };
}

export type Dashboard = NonNullable<Awaited<ReturnType<typeof getDashboard>>>;
