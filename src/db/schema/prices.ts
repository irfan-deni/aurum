import {
  check,
  date,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// Public market prices in RM, shared by all users. One row per source per day.
export const marketPrices = pgTable(
  "market_prices",
  {
    // "gold" for 1 gram from Bank Negara, or a Luno pair such as "XBTMYR".
    source: text("source").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    price: numeric("price", { precision: 28, scale: 10 }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.source, table.date] }),
    check("market_prices_price_check", sql`${table.price} > 0`),
  ],
);
