import {
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const accountMode = pgEnum("account_mode", ["demo", "live"]);

// Never store MT4 passwords here: the EA runs inside an already logged-in terminal.
export const tradingAccounts = pgTable(
  "trading_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Owner: an id from neon_auth.user. No foreign key, because Neon manages
    // that schema.
    userId: uuid("user_id").notNull(),
    label: text("label").notNull(),
    broker: text("broker").notNull(),
    server: text("server").notNull(),
    // MT4 account number. Text because it is an identifier, not a quantity.
    login: text("login").notNull(),
    // No default: demo or live must always be stated explicitly.
    mode: accountMode("mode").notNull(),
    currency: varchar("currency", { length: 3 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // Per user, so adding an account never reveals that someone else has it.
    unique("trading_accounts_user_server_login_unique").on(
      table.userId,
      table.server,
      table.login,
    ),
  ],
);
