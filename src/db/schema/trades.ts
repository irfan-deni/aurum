import {
  bigint,
  index,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { tradingAccounts } from "./accounts";
import { lots, money, price } from "./columns";

export const tradeSide = pgEnum("trade_side", ["buy", "sell"]);

// Columns shared by open and closed trades. Built fresh for each table.
const tradeColumns = () => ({
  accountId: uuid("account_id")
    .notNull()
    .references(() => tradingAccounts.id, { onDelete: "restrict" }),
  ticket: bigint("ticket", { mode: "number" }).notNull(),
  symbol: text("symbol").notNull(),
  side: tradeSide("side").notNull(),
  lots: lots("lots").notNull(),
  openPrice: price("open_price").notNull(),
  openedAt: timestamp("opened_at", { withTimezone: true }).notNull(),
  // Null when the trader set none.
  stopLoss: price("stop_loss"),
  takeProfit: price("take_profit"),
  profit: money("profit").notNull(),
  swap: money("swap").notNull(),
  commission: money("commission").notNull(),
});

// Positions as they stood at one reading. Only rows whose captured_at matches
// the account's latest snapshot are current; older ones are cleaned up.
export const openPositions = pgTable(
  "open_positions",
  {
    ...tradeColumns(),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    currentPrice: price("current_price").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.accountId, table.capturedAt, table.ticket] }),
  ],
);

export const closedTrades = pgTable(
  "closed_trades",
  {
    ...tradeColumns(),
    closePrice: price("close_price").notNull(),
    closedAt: timestamp("closed_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    // MT4 tickets are unique per account, so a resend cannot add duplicates.
    primaryKey({ columns: [table.accountId, table.ticket] }),
    index("closed_trades_account_closed_idx").on(
      table.accountId,
      table.closedAt.desc(),
    ),
  ],
);
