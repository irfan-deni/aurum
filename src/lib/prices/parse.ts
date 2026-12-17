import { Decimal } from "decimal.js";
import { z } from "zod";

// Turns replies from the price services into prices, refusing anything odd.
// Plain functions, tested in parse.test.ts.

export type Price = { source: string; date: string; price: string };

const GRAMS_PER_OUNCE = "31.1034768";

const kijangEmas = z.object({
  data: z.object({
    effective_date: z.iso.date(),
    one_oz: z.object({ buying: z.number().positive() }),
  }),
});

// Bank Negara's buying price: what it pays for a 1 oz 999.9 gold coin.
export function parseGold(reply: unknown): Price {
  const { data } = kijangEmas.parse(reply);
  return {
    source: "gold",
    date: data.effective_date,
    price: new Decimal(data.one_oz.buying).div(GRAMS_PER_OUNCE).toFixed(2),
  };
}

const tickers = z.object({ tickers: z.array(z.unknown()).min(1) });
const ticker = z.object({
  pair: z.string().regex(/^[A-Z0-9]{2,12}MYR$/),
  timestamp: z.number().positive(),
  bid: z
    .string()
    .regex(/^\d{1,15}(\.\d{1,10})?$/)
    .refine((bid) => /[1-9]/.test(bid)),
  status: z.literal("ACTIVE"),
});

const malaysiaDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Kuala_Lumpur",
});

// What buyers offer for each coin traded in RM. Other pairs, and coins with no
// usable price right now, are skipped.
export function parseCoins(reply: unknown): Price[] {
  return tickers.parse(reply).tickers.flatMap((item) => {
    const { success, data } = ticker.safeParse(item);
    if (!success) return [];
    return [
      {
        source: data.pair,
        date: malaysiaDate.format(data.timestamp),
        price: data.bid,
      },
    ];
  });
}
