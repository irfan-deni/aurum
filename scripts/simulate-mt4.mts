// Stands in for the MT4 Expert Advisor during development.
//
// 1. In Aurum, add an account: number 10000001, server Simulator-Demo, USD, demo.
// 2. Create its token.
// 3. AURUM_TOKEN=aurum_... npm run mt4:simulate
//
// Optional: AURUM_URL (default http://localhost:3000), INTERVAL_SECONDS
// (default 10) and READINGS, which stops after that many.
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

const url = new URL(process.env.AURUM_URL ?? "http://localhost:3000");
if (process.env.NEON_BRANCH !== "dev" || url.hostname !== "localhost") {
  console.error("Refusing to run: only for localhost with the dev database.");
  process.exit(1);
}
const token = process.env.AURUM_TOKEN;
if (!token) {
  console.error("Set AURUM_TOKEN to the account's token.");
  process.exit(1);
}
const interval = Number(process.env.INTERVAL_SECONDS ?? 10);
const readings = Number(process.env.READINGS ?? Infinity);

const OUNCES_PER_LOT = 100;
const now = () => Math.floor(Date.now() / 1000);
const pick = () => (Math.random() < 0.5 ? "buy" : "sell") as "buy" | "sell";

type Position = {
  ticket: number;
  side: "buy" | "sell";
  lots: number;
  open: number;
  openedAt: number;
};

let price = 4000; // invented, not a market quote
let balance = 10_000;
let ticket = now(); // rises between runs, so tickets never repeat
const positions: Position[] = [];

const profitOf = (p: Position, at: number) =>
  Math.round(
    (at - p.open) * (p.side === "buy" ? 1 : -1) * p.lots * OUNCES_PER_LOT * 100,
  ) / 100;

const common = (p: Position, profit: number) => ({
  ticket: p.ticket,
  symbol: "XAUUSD",
  side: p.side,
  lots: p.lots.toFixed(2),
  openPrice: p.open.toFixed(2),
  openedAt: p.openedAt,
  stopLoss: (p.open + (p.side === "buy" ? -20 : 20)).toFixed(2),
  takeProfit: null,
  profit: profit.toFixed(2),
  swap: "0.00",
  commission: (-7 * p.lots).toFixed(2),
});

function close(p: Position, at: number, closedAt: number) {
  const profit = profitOf(p, at);
  balance += profit - 7 * p.lots;
  return { ...common(p, profit), closePrice: at.toFixed(2), closedAt };
}

const openPosition = (openedAt: number): Position => ({
  ticket: ++ticket,
  side: pick(),
  lots: 0.1 + Math.floor(Math.random() * 3) * 0.1,
  open: price,
  openedAt,
});

// Start with some history, as a real account would.
let closed = Array.from({ length: 30 }, (_, i) => {
  const openedAt = now() - (30 - i) * 20 * 3600;
  const position = openPosition(openedAt);
  price += (Math.random() - 0.48) * 20;
  return close(position, price, openedAt + 5 * 3600);
});

for (let i = 0; i < readings; i++) {
  price += (Math.random() - 0.5) * 6;
  if (positions.length < 2 && (i === 0 || Math.random() < 0.3)) {
    positions.push(openPosition(now()));
  } else if (positions.length > 0 && Math.random() < 0.15) {
    closed.push(close(positions.shift()!, price, now()));
  }

  const floating = positions.reduce(
    (sum, p) => sum + profitOf(p, price) - 7 * p.lots,
    0,
  );
  const margin = positions.reduce((sum, p) => sum + p.open * p.lots, 0);
  const equity = balance + floating;
  const message = {
    version: 1,
    account: {
      login: "10000001",
      server: "Simulator-Demo",
      mode: "demo",
      currency: "USD",
    },
    snapshot: {
      capturedAt: now(),
      balance: balance.toFixed(2),
      equity: equity.toFixed(2),
      margin: margin.toFixed(2),
      freeMargin: (equity - margin).toFixed(2),
      nextReadingSeconds: Math.max(10, interval),
    },
    positions: positions.map((p) => ({
      ...common(p, profitOf(p, price)),
      currentPrice: price.toFixed(2),
    })),
    closedTrades: closed,
  };

  try {
    const response = await fetch(new URL("/api/mt4/sync", url), {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(message),
    });
    console.log(
      `${response.status} equity ${message.snapshot.equity}, ${positions.length} open, ${closed.length} closed sent`,
    );
    // Like the EA, keep unsent trades for the next attempt.
    if (response.ok) closed = [];
    else console.log(await response.text());
  } catch (error) {
    console.log("No connection:", (error as Error).message);
  }
  if (i + 1 < readings) {
    await new Promise((resolve) => setTimeout(resolve, interval * 1000));
  }
}
