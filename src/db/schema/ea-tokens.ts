import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { tradingAccounts } from "./accounts";

// Credential an MT4 Expert Advisor uses to send data for one account.
export const eaTokens = pgTable(
  "ea_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => tradingAccounts.id, { onDelete: "restrict" }),
    // SHA-256 of the token. The token itself is shown once and never stored.
    tokenHash: text("token_hash").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (table) => [
    // At most one working token per account.
    uniqueIndex("ea_tokens_one_active_per_account")
      .on(table.accountId)
      .where(sql`${table.revokedAt} is null`),
  ],
);
