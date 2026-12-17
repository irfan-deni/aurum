import {
  bigint,
  numeric,
  pgTable,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { tradingAccounts } from "./accounts";

// Exact decimal. Drizzle returns these as strings to avoid float rounding.
const money = (name: string) => numeric(name, { precision: 18, scale: 2 });

export const accountSnapshots = pgTable(
  "account_snapshots",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => tradingAccounts.id, { onDelete: "restrict" }),
    balance: money("balance").notNull(),
    equity: money("equity").notNull(),
    margin: money("margin").notNull(),
    freeMargin: money("free_margin").notNull(),
    // When the EA took the reading, in UTC (TimeGMT() in MQL4).
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull(),
    // When the server stored it. A large gap means delayed delivery.
    receivedAt: timestamp("received_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Makes EA retries safe, and serves "latest snapshot" lookups.
    unique("account_snapshots_account_captured_unique").on(
      table.accountId,
      table.capturedAt,
    ),
  ],
);
