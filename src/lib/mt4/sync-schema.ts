import { z } from "zod";

// The message the MT4 Expert Advisor sends. Keep mt4/AurumBridge.mq4 in step.
// Amounts travel as decimal strings, so no precision is lost on the way.

const money = z.string().regex(/^-?\d{1,16}(\.\d{1,2})?$/);
const price = z.string().regex(/^\d{1,12}(\.\d{1,6})?$/);
const lots = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/);
const text = z.string().min(1).max(128);

// Unix seconds in UTC, limited to plausible dates (2000 to 2100).
const time = z
  .int()
  .min(946_684_800)
  .max(4_102_444_800)
  .transform((seconds) => new Date(seconds * 1000));

const trade = z.strictObject({
  ticket: z.int().positive(),
  symbol: z.string().regex(/^[\x21-\x7e]{1,32}$/),
  side: z.enum(["buy", "sell"]),
  lots,
  openPrice: price,
  openedAt: time,
  stopLoss: price.nullable(),
  takeProfit: price.nullable(),
  profit: money,
  swap: money,
  commission: money,
});

export const syncSchema = z.strictObject({
  version: z.literal(1),
  account: z.strictObject({
    login: text,
    server: text,
    mode: z.enum(["demo", "live"]),
    currency: z.string().length(3),
  }),
  snapshot: z.strictObject({
    capturedAt: time,
    balance: money,
    equity: money,
    margin: money,
    freeMargin: money,
    nextReadingSeconds: z.int().min(10).max(86_400),
  }),
  positions: z.array(trade.extend({ currentPrice: price })).max(500),
  closedTrades: z
    .array(trade.extend({ closePrice: price, closedAt: time }))
    .max(100),
});

export type SyncMessage = z.infer<typeof syncSchema>;
