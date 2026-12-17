import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCoins, parseGold } from "./parse.ts";
import { unitMatches } from "./sources.ts";

const gold = (buying: unknown, effective_date = "2026-12-17") => ({
  data: { effective_date, one_oz: { buying, selling: 16264 } },
});

test("gold: ounce price becomes a gram price", () => {
  assert.deepEqual(parseGold(gold(15615)), {
    source: "gold",
    date: "2026-12-17",
    price: "502.03",
  });
});

test("gold: bad, missing and zero prices are refused", () => {
  for (const reply of [gold(0), gold("15615"), gold(-1), gold(undefined), {}]) {
    assert.throws(() => parseGold(reply));
  }
  assert.throws(() => parseGold(gold(15615, "17/12/2026")));
});

const coin = (changes = {}) => ({
  pair: "XBTMYR",
  timestamp: Date.UTC(2026, 11, 17, 17), // 1 am on the 18th in Malaysia
  bid: "193778.00",
  status: "ACTIVE",
  ...changes,
});

test("coins: RM pairs only, dated in Malaysia", () => {
  const reply = { tickers: [coin(), coin({ pair: "XBTZAR" })] };
  assert.deepEqual(parseCoins(reply), [
    { source: "XBTMYR", date: "2026-12-18", price: "193778.00" },
  ]);
});

test("coins: one bad price does not lose the others", () => {
  const bad = [{ bid: "0.00" }, { bid: "" }, { bid: "1e9" }, { status: "X" }];
  const reply = { tickers: [...bad.map(coin), coin({ pair: "ETHMYR" })] };
  assert.deepEqual(
    parseCoins(reply).map((p) => p.source),
    ["ETHMYR"],
  );
  assert.throws(() => parseCoins({ tickers: [] }));
  assert.throws(() => parseCoins({ error: "down" }));
});

test("units must fit the price", () => {
  assert.equal(unitMatches("gold", "g"), true);
  assert.equal(unitMatches("gold", null), true);
  assert.equal(unitMatches("gold", "oz"), false);
  assert.equal(unitMatches("XBTMYR", "BTC"), true);
  assert.equal(unitMatches("XBTMYR", "ETH"), false);
});
