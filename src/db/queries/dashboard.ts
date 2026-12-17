import "server-only";

import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { accountSnapshots, tradingAccounts } from "@/db/schema";
import type { Range } from "@/lib/range";

// Keep one reading per bucket, so the chart stays light however often the EA
// reports. These are fixed literals, never user input, so sql.raw is safe.
const WINDOWS: Record<Range, { length: string; bucket: string }> = {
  "7d": { length: "7 days", bucket: "1 hour" },
  "30d": { length: "30 days", bucket: "4 hours" },
  "90d": { length: "90 days", bucket: "1 day" },
};

export async function getDashboard(range: Range) {
  // The page has no login yet, so live accounts must never be returned here.
  const [account] = await db
    .select({
      id: tradingAccounts.id,
      label: tradingAccounts.label,
      broker: tradingAccounts.broker,
      currency: tradingAccounts.currency,
    })
    .from(tradingAccounts)
    .where(eq(tradingAccounts.mode, "demo"))
    .orderBy(asc(tradingAccounts.createdAt), asc(tradingAccounts.id))
    .limit(1);

  if (!account) return null;

  const { length, bucket } = WINDOWS[range];
  // Buckets start at midnight in Malaysia.
  const bucketStart = sql`date_bin(${sql.raw(`interval '${bucket}'`)}, ${accountSnapshots.capturedAt}, timestamptz '2000-01-01 00:00:00+08')`;

  const [[latest], points] = await Promise.all([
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
      })
      .from(accountSnapshots)
      .where(eq(accountSnapshots.accountId, account.id))
      .orderBy(desc(accountSnapshots.capturedAt))
      .limit(1),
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
          gte(
            accountSnapshots.capturedAt,
            sql`now() - ${sql.raw(`interval '${length}'`)}`,
          ),
        ),
      )
      .orderBy(bucketStart, desc(accountSnapshots.capturedAt)),
  ]);

  return { account, latest: latest ?? null, points };
}

export type Dashboard = NonNullable<Awaited<ReturnType<typeof getDashboard>>>;
