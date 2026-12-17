import type { Portfolio } from "@/db/queries/wealth";
import type { EntryPlatform } from "./entry-form";

// Only what the form needs is sent to the browser.
export function entryPlatforms(portfolio: Portfolio): EntryPlatform[] {
  return portfolio.accounts.map((account) => ({
    id: account.id,
    name: account.name,
    hasCash: Number(account.cash) > 0,
    holdings: account.holdings.map(({ id, name, tracking, unitLabel }) => ({
      id,
      name,
      tracking,
      unitLabel,
    })),
  }));
}
