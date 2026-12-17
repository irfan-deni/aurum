// Choices shared by the database, the forms and the pages.

export const PLATFORMS = [
  "luno",
  "wahed",
  "moomoo",
  "gold",
  "asnb",
  "bank",
  "other",
] as const;
export type Platform = (typeof PLATFORMS)[number];
export const PLATFORM_LABELS: Record<Platform, string> = {
  luno: "Luno",
  wahed: "Wahed",
  moomoo: "Moomoo MY",
  gold: "Gold account (Bursa Gold Dinar, MIGA-i)",
  asnb: "ASNB (ASB, ASM)",
  bank: "Bank or cash",
  other: "Other",
};

export const CATEGORIES = [
  "gold",
  "jewellery",
  "shares",
  "fund",
  "crypto",
  "asnb",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];
export const CATEGORY_LABELS: Record<Category, string> = {
  gold: "Gold savings",
  jewellery: "Gold that is worn",
  shares: "Shares and ETFs",
  fund: "Managed funds",
  crypto: "Crypto",
  asnb: "ASB and ASNB",
  other: "Other",
};

export const TRANSACTION_TYPES = [
  "buy",
  "sell",
  "deposit",
  "withdrawal",
  "income",
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];
export const TRANSACTION_LABELS: Record<TransactionType, string> = {
  buy: "Buy",
  sell: "Sell",
  deposit: "Deposit",
  withdrawal: "Withdrawal",
  income: "Income",
};

// Luno sync can add free coins, and fees charged on their own.
export function entryLabel(type: TransactionType, amount: string) {
  if (Number(amount) > 0) return TRANSACTION_LABELS[type];
  return type === "buy" ? "Reward" : type === "withdrawal" ? "Fee" : "Entry";
}

export type Tracking = "units" | "value";

// Wahed and ASNB show one total rather than a price people look up.
export function suggestsUnits(category: Category) {
  return category !== "fund" && category !== "asnb";
}

export type ZakatRule = "full" | "amount" | "none" | "undecided";
export const ZAKAT_RULE_LABELS: Record<ZakatRule, string> = {
  full: "Count the full value",
  amount: "Count a set amount",
  none: "Do not count",
  undecided: "Not decided yet",
};

// Starting points only. The user can change every one.
export const DEFAULT_ZAKAT_RULE: Record<Category, ZakatRule> = {
  gold: "full",
  jewellery: "none",
  shares: "full",
  fund: "full",
  crypto: "full",
  asnb: "undecided",
  other: "undecided",
};

// Shown beside the choice. These explain; they do not decide for the user.
export const ZAKAT_NOTES: Record<Category, string> = {
  gold: "Gold kept as savings is normally counted at its full value.",
  jewellery:
    "Gold that is worn is often not counted up to a limit. The limit differs by state, so check with your zakat authority.",
  shares:
    "Methods differ for shares kept long term. The full value is the simplest choice.",
  fund: "Methods differ for long-term portfolios. The full value is the simplest choice.",
  crypto: "Crypto is normally counted at its full value in RM.",
  asnb: "It depends on your unit class. Class B: ASNB already deducts zakat from your distributions, so counting it here could pay twice. Class A: nothing is deducted, so you work it out yourself. Methods differ by state, so check asnb.com.my/zakat and your zakat authority.",
  other: "Check with your zakat authority how this is counted.",
};
