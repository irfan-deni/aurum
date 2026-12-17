import {
  bigint,
  integer,
  pgTable,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { tradingAccounts } from "./accounts";
import { money } from "./columns";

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
    // When the EA said it would report next. Used to tell if MT4 is offline.
    nextReadingSeconds: integer("next_reading_seconds").notNull().default(1800),
  },
  (table) => [
    // Makes EA retries safe, and serves "latest snapshot" lookups.
    unique("account_snapshots_account_captured_unique").on(
      table.accountId,
      table.capturedAt,
    ),
  ],
);
