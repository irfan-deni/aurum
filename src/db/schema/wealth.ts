import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { CATEGORIES, PLATFORMS, TRANSACTION_TYPES } from "@/lib/wealth/options";
import { money } from "./columns";

// Every table has user_id. Composite foreign keys mean the database itself
// refuses to link one user's rows to another user's.

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

// Enough decimals for small crypto amounts and their prices.
const precise = (name: string) => numeric(name, { precision: 28, scale: 10 });

export const platform = pgEnum("platform", PLATFORMS);
export const holdingCategory = pgEnum("holding_category", CATEGORIES);
export const holdingTracking = pgEnum("holding_tracking", ["units", "value"]);
export const transactionType = pgEnum("transaction_type", TRANSACTION_TYPES);
export const zakatRule = pgEnum("zakat_rule", [
  "full",
  "amount",
  "none",
  "undecided",
]);
export const nisabSource = pgEnum("nisab_source", ["gold", "official", "auto"]);

export const wealthAccounts = pgTable(
  "wealth_accounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    platform: platform("platform").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    unique("wealth_accounts_id_user_unique").on(table.id, table.userId),
    index("wealth_accounts_user_idx").on(table.userId),
  ],
);

export const holdings = pgTable(
  "holdings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    accountId: uuid("account_id").notNull(),
    name: text("name").notNull(),
    category: holdingCategory("category").notNull(),
    // units: quantity x price. value: the total the platform shows.
    tracking: holdingTracking("tracking").notNull(),
    unitLabel: text("unit_label"),
    // An automatic price from market_prices, or null when prices are typed.
    priceSource: text("price_source"),
    // The coin this holds, when Luno sync created it.
    lunoAsset: text("luno_asset"),
    zakatRule: zakatRule("zakat_rule").notNull(),
    // Only used when zakat_rule is "amount".
    zakatAmount: money("zakat_amount"),
    createdAt: createdAt(),
  },
  (table) => [
    foreignKey({
      name: "holdings_account_fk",
      columns: [table.accountId, table.userId],
      foreignColumns: [wealthAccounts.id, wealthAccounts.userId],
    }).onDelete("restrict"),
    unique("holdings_id_user_unique").on(table.id, table.userId),
    unique("holdings_id_account_unique").on(table.id, table.accountId),
    unique("holdings_account_asset_unique").on(
      table.accountId,
      table.lunoAsset,
    ),
    index("holdings_user_idx").on(table.userId),
    check(
      "holdings_price_source_check",
      sql`${table.priceSource} is null or ${table.tracking} = 'units'`,
    ),
    check(
      "holdings_zakat_amount_check",
      sql`(${table.zakatRule} = 'amount') = (${table.zakatAmount} is not null)`,
    ),
  ],
);

// The journal. Quantities, costs and cash are always worked out from these rows.
export const transactions = pgTable(
  "transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    accountId: uuid("account_id").notNull(),
    holdingId: uuid("holding_id"),
    type: transactionType("type").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    quantity: precise("quantity"),
    // RM, before the fee. Luno amounts can have parts of a sen.
    amount: precise("amount").notNull(),
    fee: precise("fee").notNull().default("0"),
    // Buy: paid with new money. Sell: proceeds left the account.
    external: boolean("external").notNull().default(false),
    notes: text("notes"),
    // Set for imported entries: "luno" and Luno's reference.
    source: text("source", { enum: ["luno"] }),
    sourceRef: text("source_ref"),
    createdAt: createdAt(),
  },
  (table) => [
    foreignKey({
      name: "transactions_account_fk",
      columns: [table.accountId, table.userId],
      foreignColumns: [wealthAccounts.id, wealthAccounts.userId],
    }).onDelete("restrict"),
    foreignKey({
      name: "transactions_holding_fk",
      columns: [table.holdingId, table.accountId],
      foreignColumns: [holdings.id, holdings.accountId],
    }).onDelete("restrict"),
    unique("transactions_account_source_unique").on(
      table.accountId,
      table.sourceRef,
    ),
    index("transactions_user_date_idx").on(table.userId, table.date.desc()),
    check(
      "transactions_holding_check",
      sql`case when ${table.type} in ('buy', 'sell') then ${table.holdingId} is not null when ${table.type} in ('deposit', 'withdrawal') then ${table.holdingId} is null else true end`,
    ),
    check(
      "transactions_amounts_check",
      sql`(${table.amount} > 0 or (${table.amount} = 0 and ${table.source} is not null)) and ${table.fee} >= 0 and (${table.quantity} is null or ${table.quantity} > 0)`,
    ),
  ],
);

// What a holding was worth on a date: a price per unit, or a total.
export const valuations = pgTable(
  "valuations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    holdingId: uuid("holding_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    value: precise("value").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "valuations_holding_fk",
      columns: [table.holdingId, table.userId],
      foreignColumns: [holdings.id, holdings.userId],
    }).onDelete("cascade"),
    unique("valuations_holding_date_unique").on(table.holdingId, table.date),
    check("valuations_value_check", sql`${table.value} >= 0`),
  ],
);

export const zakatSettings = pgTable("zakat_settings", {
  userId: uuid("user_id").primaryKey(),
  nisabSource: nisabSource("nisab_source").notNull(),
  // RM per gram when the source is gold, or the nisab itself when official.
  // For auto: the gold price when saved, used only if no market price exists.
  nisabValue: money("nisab_value").notNull(),
  nisabDate: date("nisab_date", { mode: "string" }).notNull(),
  yearStart: date("year_start", { mode: "string" }),
});
