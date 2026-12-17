import "server-only";

import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, lt, max, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  holdings,
  lunoConnections,
  lunoRows,
  lunoValues,
  transactions,
  wealthAccounts,
} from "@/db/schema";
import { requireUser } from "@/lib/auth/require-user";
import { trimZeros } from "@/lib/format";
import {
  getBalances,
  getRows,
  LunoError,
  MAX_ROWS,
  type LunoProblem,
} from "@/lib/luno/client";
import { decryptKey, encryptKey, type LunoKey } from "@/lib/luno/encryption";
import { buildJournal, type LunoRow } from "@/lib/luno/journal";
import { coinName, sourceUnit } from "@/lib/prices/sources";
import { getMarketPrices } from "./prices";

// As in wealth.ts, every function starts with requireUser(). There is one
// connection per person, so no function takes a connection id.

const LOCK_MS = 5 * 60 * 1000;
// Stop fetching in good time for the server's own limit; the next sync goes on.
const FETCH_MS = 20 * 1000;
const WRITE_CHUNK = 500;

export const lunoIsSetUp = () => Boolean(process.env.LUNO_KEY_SECRET);

async function findConnection(userId: string) {
  const [row] = await db
    .select()
    .from(lunoConnections)
    .where(eq(lunoConnections.userId, userId));
  return row;
}

const lockIsFree = () =>
  or(
    isNull(lunoConnections.syncingSince),
    lt(lunoConnections.syncingSince, new Date(Date.now() - LOCK_MS)),
  );

export const PROBLEM_TEXT: Record<LunoProblem, string> = {
  refused:
    "Luno refused the key. It may have been deleted, or not approved yet in the Luno app.",
  unavailable: "Luno could not be reached. Try again shortly.",
  unexpected:
    "Luno replied with something Aurum does not understand, so nothing was changed.",
};

// Tries the key, then saves it encrypted. Also used to replace a key.
export async function connectLuno(key: LunoKey): Promise<string | undefined> {
  const { id: userId } = await requireUser();

  let balances;
  try {
    balances = await getBalances(key);
    // Balances and history are separate permissions, so try both.
    if (balances[0]) await getRows(key, balances[0].lunoAccountId, 1);
  } catch (error) {
    if (error instanceof LunoError) return PROBLEM_TEXT[error.problem];
    throw error;
  }
  const encryptedKey = encryptKey(key, userId, process.env.LUNO_KEY_SECRET);

  const existing = await findConnection(userId);
  if (existing) {
    const known = await db
      .selectDistinct({ id: lunoRows.lunoAccountId })
      .from(lunoRows)
      .where(eq(lunoRows.connectionId, existing.id));
    const ids = new Set(balances.map((b) => b.lunoAccountId));
    if (known.length > 0 && !known.some(({ id }) => ids.has(id))) {
      return "This key belongs to a different Luno account. Disconnect the current one first.";
    }
    await db
      .update(lunoConnections)
      .set({ encryptedKey, problem: null, attemptedAt: null })
      .where(eq(lunoConnections.id, existing.id));
    return;
  }

  const platforms = await db
    .select({
      id: wealthAccounts.id,
      typed: sql<number>`count(${transactions.id}) filter (where ${transactions.source} is null)::int`,
    })
    .from(wealthAccounts)
    .leftJoin(transactions, eq(transactions.accountId, wealthAccounts.id))
    .where(
      and(
        eq(wealthAccounts.userId, userId),
        eq(wealthAccounts.platform, "luno"),
      ),
    )
    .groupBy(wealthAccounts.id);
  if (platforms.some((p) => p.typed > 0)) {
    return "You already have Luno entries you typed yourself. Delete them from the journal first, so nothing is counted twice.";
  }

  const accountId = platforms[0]?.id ?? randomUUID();
  await db.batch([
    db
      .insert(wealthAccounts)
      .values({ id: accountId, userId, name: "Luno", platform: "luno" })
      .onConflictDoNothing(),
    db.insert(lunoConnections).values({ userId, accountId, encryptedKey }),
  ]);
}

// Fetches new rows, then brings the journal in line with them.
// Returns true when there is more history to fetch.
// force: the person pressed the button, rather than opening a page.
export async function syncLuno({ force }: { force: boolean }) {
  const { id: userId } = await requireUser();
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const [connection] = await db
    .update(lunoConnections)
    .set({ syncingSince: sql`now()`, attemptedAt: sql`now()` })
    .where(
      and(
        eq(lunoConnections.userId, userId),
        lockIsFree(),
        force
          ? undefined
          : or(
              isNull(lunoConnections.attemptedAt),
              lt(lunoConnections.attemptedAt, hourAgo),
            ),
      ),
    )
    .returning();
  if (!connection) return false;

  let hasMore = false;
  const mine = eq(lunoConnections.id, connection.id);
  let result: Partial<typeof lunoConnections.$inferInsert>;
  try {
    const key = decryptKey(
      connection.encryptedKey,
      userId,
      process.env.LUNO_KEY_SECRET,
    );
    const { complete, balances, added } = await fetchRows(connection, key);
    if (added || connection.needsRebuild) await rebuildJournal(connection);
    hasMore = !complete && added;
    result = complete
      ? { syncedAt: new Date(), balances, problem: null }
      : // More to fetch: let the next page view carry on at once.
        { attemptedAt: null, problem: null };
  } catch (error) {
    if (!(error instanceof LunoError))
      console.error("Luno sync failed:", error);
    const problem = error instanceof LunoError ? error.problem : "unexpected";
    result = { problem };
  }
  await db
    .update(lunoConnections)
    .set({ ...result, syncingSince: null })
    .where(mine);
  return hasMore;
}

type Connection = typeof lunoConnections.$inferSelect;

async function fetchRows(connection: Connection, key: LunoKey) {
  const deadline = Date.now() + FETCH_MS;
  // Read first: anything that happens during the sync then shows up as rows
  // newer than these totals, and is settled by the next sync.
  const balances = await getBalances(key);
  const saved = await db
    .select({ id: lunoRows.lunoAccountId, last: max(lunoRows.rowIndex) })
    .from(lunoRows)
    .where(eq(lunoRows.connectionId, connection.id))
    .groupBy(lunoRows.lunoAccountId);
  const lastRow = new Map(saved.map((s) => [s.id, s.last ?? 0]));
  let added = false;

  for (const { lunoAccountId } of balances) {
    let next = (lastRow.get(lunoAccountId) ?? 0) + 1;
    for (;;) {
      if (Date.now() > deadline) return { complete: false, balances, added };
      const rows = (await getRows(key, lunoAccountId, next)).filter(
        (row) => row.rowIndex >= next,
      );
      if (rows.length === 0) break;
      await saveRows(connection, rows);
      added = true;
      next = Math.max(...rows.map((row) => row.rowIndex)) + 1;
      if (rows.length < MAX_ROWS) break;
    }
  }
  return {
    complete: true,
    balances: balances.map(({ asset, balance, reserved }) => ({
      asset,
      balance,
      reserved,
    })),
    added,
  };
}

async function saveRows({ id, userId }: Connection, rows: LunoRow[]) {
  await db.batch([
    db
      .insert(lunoRows)
      .values(rows.map((row) => ({ ...row, connectionId: id, userId })))
      .onConflictDoNothing(),
    // Kept until the journal includes these rows, even if this run stops here.
    db
      .update(lunoConnections)
      .set({ needsRebuild: true })
      .where(eq(lunoConnections.id, id)),
  ]);
}

async function readJournal(connectionId: string) {
  const [rows, values] = await db.batch([
    db.select().from(lunoRows).where(eq(lunoRows.connectionId, connectionId)),
    db
      .select()
      .from(lunoValues)
      .where(eq(lunoValues.connectionId, connectionId)),
  ]);
  return buildJournal(rows, new Map(values.map((v) => [v.reference, v.value])));
}

// Works out the whole journal again and writes only what differs, in one
// transaction. Running it twice changes nothing.
async function rebuildJournal({ id, userId, accountId }: Connection) {
  const { entries, checks } = await readJournal(id);

  const assets = [...new Set(entries.flatMap((e) => e.asset ?? []))];
  if (assets.length > 0) {
    const market = await getMarketPrices();
    await db
      .insert(holdings)
      .values(
        assets.map((asset) => ({
          userId,
          accountId,
          name: coinName(asset),
          category: "crypto" as const,
          tracking: "units" as const,
          unitLabel: sourceUnit(asset),
          priceSource: market.has(`${asset}MYR`) ? `${asset}MYR` : null,
          zakatRule: "full" as const,
          lunoAsset: asset,
        })),
      )
      .onConflictDoNothing();
  }
  const [coins, existing] = await db.batch([
    db
      .select({ id: holdings.id, asset: holdings.lunoAsset })
      .from(holdings)
      .where(eq(holdings.accountId, accountId)),
    db
      .select()
      .from(transactions)
      .where(
        and(
          eq(transactions.accountId, accountId),
          eq(transactions.source, "luno"),
        ),
      ),
  ]);
  const holdingOf = new Map(coins.map((c) => [c.asset, c.id]));

  const wanted = entries.map((entry) => ({
    userId,
    accountId,
    holdingId: entry.asset ? (holdingOf.get(entry.asset) ?? null) : null,
    type: entry.type,
    date: entry.date,
    quantity: entry.quantity,
    amount: entry.amount,
    fee: entry.fee,
    external: entry.external,
    createdAt: entry.at,
    source: "luno" as const,
    sourceRef: entry.ref,
  }));
  type Figures = Omit<(typeof wanted)[number], "sourceRef" | "source">;
  const fingerprint = (t: Figures) =>
    JSON.stringify([
      t.holdingId,
      t.type,
      t.date,
      t.quantity && trimZeros(t.quantity),
      trimZeros(t.amount),
      trimZeros(t.fee),
      t.external,
      t.createdAt.getTime(),
    ]);
  const before = new Map(existing.map((t) => [t.sourceRef, fingerprint(t)]));
  const changed = wanted.filter(
    (t) => before.get(t.sourceRef) !== fingerprint(t),
  );
  const refs = new Set(wanted.map((t) => t.sourceRef));
  const removed = existing.filter((t) => !refs.has(t.sourceRef ?? ""));

  const writes = [];
  for (let i = 0; i < changed.length; i += WRITE_CHUNK) {
    writes.push(
      db
        .insert(transactions)
        .values(changed.slice(i, i + WRITE_CHUNK))
        .onConflictDoUpdate({
          target: [transactions.accountId, transactions.sourceRef],
          // Everything except the user's own notes.
          set: {
            holdingId: sql`excluded.holding_id`,
            type: sql`excluded.type`,
            date: sql`excluded.date`,
            quantity: sql`excluded.quantity`,
            amount: sql`excluded.amount`,
            fee: sql`excluded.fee`,
            external: sql`excluded.external`,
            createdAt: sql`excluded.created_at`,
          },
        }),
    );
  }
  if (removed.length > 0) {
    writes.push(
      db.delete(transactions).where(
        inArray(
          transactions.id,
          removed.map((t) => t.id),
        ),
      ),
    );
  }
  await db.batch([
    db
      .update(lunoConnections)
      .set({ needsRebuild: false, toCheck: checks.length })
      .where(eq(lunoConnections.id, id)),
    ...writes,
  ]);
}

// Saves what an unclear transaction was worth.
export async function settleLunoCheck(
  reference: string,
  value: string,
): Promise<string | undefined> {
  const { id: userId } = await requireUser();
  const connection = await findConnection(userId);
  if (!connection) return "Luno is not connected.";
  const { checks } = await readJournal(connection.id);
  const check = checks.find((c) => c.reference === reference);
  if (!check || check.shape === "unsupported") {
    return "This transaction no longer needs checking.";
  }
  await db.batch([
    db
      .insert(lunoValues)
      .values({ connectionId: connection.id, userId, reference, value })
      .onConflictDoUpdate({
        target: [lunoValues.connectionId, lunoValues.reference],
        set: { value },
      }),
    db
      .update(lunoConnections)
      .set({ needsRebuild: true })
      .where(eq(lunoConnections.id, connection.id)),
  ]);
  await rebuildJournal(connection);
}

// Deletes the key and Luno's rows. The platform and its entries either stay,
// as ordinary entries, or go too.
export async function disconnectLuno({
  removeEntries,
}: {
  removeEntries: boolean;
}): Promise<string | undefined> {
  const { id: userId } = await requireUser();
  const [gone] = await db
    .delete(lunoConnections)
    .where(and(eq(lunoConnections.userId, userId), lockIsFree()))
    .returning({ accountId: lunoConnections.accountId });
  if (!gone) {
    return (await findConnection(userId))
      ? "A sync is running. Try again in a minute."
      : undefined;
  }
  if (removeEntries) {
    const { accountId } = gone;
    await db.batch([
      db.delete(transactions).where(eq(transactions.accountId, accountId)),
      db.delete(holdings).where(eq(holdings.accountId, accountId)),
      db.delete(wealthAccounts).where(eq(wealthAccounts.id, accountId)),
    ]);
  }
}

// For the Luno page: whether it is connected, and what needs checking.
export async function getLunoChecks() {
  const { id: userId } = await requireUser();
  const connection = await findConnection(userId);
  if (!connection) return null;
  return connection.toCheck > 0
    ? (await readJournal(connection.id)).checks
    : [];
}
