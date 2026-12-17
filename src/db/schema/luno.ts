import {
  boolean,
  foreignKey,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { LunoBalance } from "@/lib/luno/journal";
import { wealthAccounts } from "./wealth";

const moment = (name: string) => timestamp(name, { withTimezone: true });

// One read-only Luno key per person, filling in one platform.
export const lunoConnections = pgTable(
  "luno_connections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().unique(),
    accountId: uuid("account_id").notNull(),
    // See src/lib/luno/encryption.ts. Never sent to the browser.
    encryptedKey: text("encrypted_key").notNull(),
    syncingSince: moment("syncing_since"), // a lock against two syncs at once
    attemptedAt: moment("attempted_at"),
    syncedAt: moment("synced_at"), // the last complete sync
    problem: text("problem", {
      enum: ["refused", "unavailable", "unexpected"],
    }),
    // Rows were saved that the journal does not include yet.
    needsRebuild: boolean("needs_rebuild").notNull().default(true),
    toCheck: integer("to_check").notNull().default(0),
    balances: jsonb("balances").$type<LunoBalance[]>().notNull().default([]),
    createdAt: moment("created_at").notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "luno_connections_account_fk",
      columns: [table.accountId, table.userId],
      foreignColumns: [wealthAccounts.id, wealthAccounts.userId],
    }).onDelete("restrict"),
    unique("luno_connections_id_user_unique").on(table.id, table.userId),
  ],
);

// Luno's own rows, exactly as received. The journal is built from these.
export const lunoRows = pgTable(
  "luno_rows",
  {
    connectionId: uuid("connection_id").notNull(),
    userId: uuid("user_id").notNull(),
    lunoAccountId: text("luno_account_id").notNull(),
    rowIndex: integer("row_index").notNull(),
    currency: text("currency").notNull(),
    at: moment("at").notNull(),
    kind: text("kind").notNull(),
    delta: numeric("delta", { precision: 38, scale: 18 }).notNull(),
    reference: text("reference").notNull(),
    description: text("description").notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.connectionId, table.lunoAccountId, table.rowIndex],
    }),
    foreignKey({
      name: "luno_rows_connection_fk",
      columns: [table.connectionId, table.userId],
      foreignColumns: [lunoConnections.id, lunoConnections.userId],
    }).onDelete("cascade"),
  ],
);

// What the user said an unclear Luno transaction was worth, in RM.
export const lunoValues = pgTable(
  "luno_values",
  {
    connectionId: uuid("connection_id").notNull(),
    userId: uuid("user_id").notNull(),
    reference: text("reference").notNull(),
    value: numeric("value", { precision: 18, scale: 2 }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.connectionId, table.reference] }),
    foreignKey({
      name: "luno_values_connection_fk",
      columns: [table.connectionId, table.userId],
      foreignColumns: [lunoConnections.id, lunoConnections.userId],
    }).onDelete("cascade"),
  ],
);
