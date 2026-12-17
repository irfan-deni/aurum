import "server-only";

import { desc, sql } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { marketPrices } from "@/db/schema";
import { FEEDS, type Feed } from "@/lib/prices/fetch";
import { GOLD } from "@/lib/prices/sources";

const MAX_AGE_MS = 60 * 60 * 1000;
// After a failure, wait before trying again so pages stay quick.
const RETRY_MS = 60 * 1000;
const lastFailure: Partial<Record<Feed, number>> = {};

const feedOf = (source: string): Feed => (source === GOLD ? "gold" : "coins");

function latestPrices() {
  return db
    .selectDistinctOn([marketPrices.source])
    .from(marketPrices)
    .orderBy(marketPrices.source, desc(marketPrices.date));
}

// Fetches one feed and saves it. Returns false if the old prices still stand.
async function refresh(feed: Feed) {
  if (Date.now() - (lastFailure[feed] ?? 0) < RETRY_MS) return false;
  try {
    const prices = await FEEDS[feed]();
    if (prices.length === 0) throw new Error("No usable prices");
    await db
      .insert(marketPrices)
      .values(prices)
      .onConflictDoUpdate({
        target: [marketPrices.source, marketPrices.date],
        set: { price: sql`excluded.price`, updatedAt: sql`now()` },
      });
    return true;
  } catch (error) {
    lastFailure[feed] = Date.now();
    console.error(`Updating ${feed} prices failed:`, error);
    return false;
  }
}

// The latest price of every source, refreshed when over an hour old. If a
// service is down, the last saved prices are returned with their own dates.
export const getMarketPrices = cache(async () => {
  let rows = await latestPrices();
  const stale = (Object.keys(FEEDS) as Feed[]).filter((feed) => {
    const checked = rows
      .filter((row) => feedOf(row.source) === feed)
      .map((row) => row.updatedAt.getTime());
    return Date.now() - Math.max(0, ...checked) > MAX_AGE_MS;
  });
  if (stale.length > 0) {
    const updated = await Promise.all(stale.map(refresh));
    if (updated.some(Boolean)) rows = await latestPrices();
  }
  return new Map(rows.map((row) => [row.source, row]));
});
