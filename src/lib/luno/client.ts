import "server-only";

import { Decimal } from "decimal.js";
import { z } from "zod";
import { lunoUrl } from "@/lib/prices/fetch";
import type { LunoKey } from "./encryption";
import type { LunoBalance, LunoRow } from "./journal";

// Reads a Luno account. These two GET requests are the only ones Aurum makes
// with a user's key: there is no code here that can trade or withdraw.

export type LunoProblem = "refused" | "unavailable" | "unexpected";
export class LunoError extends Error {
  constructor(public problem: LunoProblem) {
    super(`Luno: ${problem}`);
  }
}

const TIMEOUT_MS = 10_000;
export const MAX_ROWS = 1000;

// Luno sends some amounts as text and some as numbers.
const amount = z
  .union([z.string().max(60), z.number()])
  .transform((value, context) => {
    try {
      const parsed = new Decimal(value);
      if (parsed.isFinite()) return parsed.toFixed();
    } catch {}
    context.addIssue({ code: "custom", message: "Not a number" });
    return z.NEVER;
  });
const asset = z.string().regex(/^[A-Z0-9]{2,12}$/);

const balances = z.object({
  balance: z
    .array(
      z.object({
        account_id: z.string().regex(/^\d{1,20}$/),
        asset,
        balance: amount,
        reserved: amount,
      }),
    )
    .nullish(),
});

const transactions = z.object({
  transactions: z
    .array(
      z.object({
        row_index: z.number().int().positive(),
        timestamp: z.number().int().positive(),
        currency: asset,
        kind: z.string().max(40),
        balance_delta: amount,
        reference: z.string().max(200).nullish(),
        description: z.string().nullish(),
      }),
    )
    .max(MAX_ROWS)
    .nullish(),
});

async function read<T>(key: LunoKey, path: string, schema: z.ZodType<T>) {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(lunoUrl() + path, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${key.id}:${key.secret}`).toString("base64")}`,
      },
      cache: "no-store",
      redirect: "error", // never pass the key on to another address
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) body = await response.json();
  } catch {
    throw new LunoError("unavailable");
  }
  if (response.status === 401 || response.status === 403) {
    throw new LunoError("refused");
  }
  if (!response.ok) throw new LunoError("unavailable");
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    // Field names only: the reply itself is private.
    const fields = parsed.error.issues.map((issue) => issue.path.join("."));
    console.error("Unexpected reply from Luno:", fields.slice(0, 5));
    throw new LunoError("unexpected");
  }
  return parsed.data;
}

export async function getBalances(
  key: LunoKey,
): Promise<(LunoBalance & { lunoAccountId: string })[]> {
  const { balance } = await read(key, "/api/1/balance", balances);
  return (balance ?? []).map((b) => ({
    lunoAccountId: b.account_id,
    asset: b.asset,
    balance: b.balance,
    reserved: b.reserved,
  }));
}

// Rows are numbered from 1, the oldest.
export async function getRows(
  key: LunoKey,
  lunoAccountId: string,
  fromRow: number,
): Promise<LunoRow[]> {
  const query = `min_row=${fromRow}&max_row=${fromRow + MAX_ROWS}`;
  const reply = await read(
    key,
    `/api/1/accounts/${lunoAccountId}/transactions?${query}`,
    transactions,
  );
  return (reply.transactions ?? []).map((t) => ({
    lunoAccountId,
    rowIndex: t.row_index,
    currency: t.currency,
    at: new Date(t.timestamp),
    kind: t.kind,
    delta: t.balance_delta,
    reference: t.reference ?? "",
    description: (t.description ?? "").slice(0, 300),
  }));
}
