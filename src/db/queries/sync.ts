import "server-only";

import { and, eq, isNull, lt, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { db } from "@/db";
import {
  accountSnapshots,
  closedTrades,
  eaTokens,
  openPositions,
  tradingAccounts,
} from "@/db/schema";
import type { SyncMessage } from "@/lib/mt4/sync-schema";

// Used by the EA endpoint, which authenticates with a token instead of a login.

export async function findAccountByTokenHash(tokenHash: string) {
  const [row] = await db
    .select({
      tokenId: eaTokens.id,
      id: tradingAccounts.id,
      login: tradingAccounts.login,
      server: tradingAccounts.server,
      mode: tradingAccounts.mode,
      currency: tradingAccounts.currency,
    })
    .from(eaTokens)
    .innerJoin(tradingAccounts, eq(eaTokens.accountId, tradingAccounts.id))
    .where(and(eq(eaTokens.tokenHash, tokenHash), isNull(eaTokens.revokedAt)));
  return row ?? null;
}

// db.batch() is one transaction: either everything is saved or nothing is.
// Every insert ignores rows that already exist, so resending is harmless.
export async function saveSync(
  accountId: string,
  tokenId: string,
  { snapshot, positions, closedTrades: closed }: SyncMessage,
) {
  const { capturedAt } = snapshot;
  const statements: [BatchItem<"pg">, ...BatchItem<"pg">[]] = [
    db
      .insert(accountSnapshots)
      .values({ accountId, ...snapshot })
      .onConflictDoNothing(),
    db
      .delete(openPositions)
      .where(
        and(
          eq(openPositions.accountId, accountId),
          lt(openPositions.capturedAt, capturedAt),
        ),
      ),
    db
      .update(eaTokens)
      .set({ lastUsedAt: sql`now()` })
      .where(eq(eaTokens.id, tokenId)),
  ];
  if (positions.length > 0) {
    statements.push(
      db
        .insert(openPositions)
        .values(positions.map((p) => ({ ...p, accountId, capturedAt })))
        .onConflictDoNothing(),
    );
  }
  if (closed.length > 0) {
    statements.push(
      db
        .insert(closedTrades)
        .values(closed.map((trade) => ({ ...trade, accountId })))
        .onConflictDoNothing(),
    );
  }
  await db.batch(statements);
}
