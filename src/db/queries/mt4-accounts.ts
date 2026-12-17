import "server-only";

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { eaTokens, tradingAccounts } from "@/db/schema";
import { requireUser } from "@/lib/auth/require-user";
import { createToken, hashToken } from "@/lib/mt4/token";

// Thrown when an id is missing or belongs to someone else; the two look alike.
const notFound = () => new Error("Account not found");

const ownedBy = (userId: string, accountId: string) =>
  and(eq(tradingAccounts.id, accountId), eq(tradingAccounts.userId, userId));

export async function listAccounts() {
  const user = await requireUser();
  return db
    .select({
      id: tradingAccounts.id,
      label: tradingAccounts.label,
      broker: tradingAccounts.broker,
      server: tradingAccounts.server,
      login: tradingAccounts.login,
      mode: tradingAccounts.mode,
      currency: tradingAccounts.currency,
      tokenCreatedAt: eaTokens.createdAt,
      tokenLastUsedAt: eaTokens.lastUsedAt,
    })
    .from(tradingAccounts)
    .leftJoin(
      eaTokens,
      and(
        eq(eaTokens.accountId, tradingAccounts.id),
        isNull(eaTokens.revokedAt),
      ),
    )
    .where(eq(tradingAccounts.userId, user.id))
    .orderBy(asc(tradingAccounts.createdAt), asc(tradingAccounts.id));
}

export type AccountRow = Awaited<ReturnType<typeof listAccounts>>[number];

// Returns false when that login and server already exist.
export async function createAccount(
  values: Pick<
    typeof tradingAccounts.$inferInsert,
    "label" | "broker" | "server" | "login" | "mode" | "currency"
  >,
) {
  const user = await requireUser();
  const created = await db
    .insert(tradingAccounts)
    .values({ ...values, userId: user.id })
    .onConflictDoNothing()
    .returning({ id: tradingAccounts.id });
  return created.length > 0;
}

async function requireOwnAccount(accountId: string) {
  const user = await requireUser();
  const [account] = await db
    .select({ id: tradingAccounts.id })
    .from(tradingAccounts)
    .where(ownedBy(user.id, accountId));
  if (!account) throw notFound();
}

const revokeActive = (accountId: string) =>
  db
    .update(eaTokens)
    .set({ revokedAt: sql`now()` })
    .where(and(eq(eaTokens.accountId, accountId), isNull(eaTokens.revokedAt)));

// Replaces any working token. The return value is the only copy of the new one.
export async function issueToken(accountId: string) {
  await requireOwnAccount(accountId);
  const token = createToken();
  await db.batch([
    revokeActive(accountId),
    db.insert(eaTokens).values({ accountId, tokenHash: hashToken(token) }),
  ]);
  return token;
}

export async function revokeToken(accountId: string) {
  await requireOwnAccount(accountId);
  await revokeActive(accountId);
}
