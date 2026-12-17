// Gives one user a fake MT4 account in the dev database.
// Run with: npm run db:seed -- you@example.com
import { neon } from "@neondatabase/serverless";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd());

if (process.env.NEON_BRANCH !== "dev") {
  console.error("Refusing to seed: NEON_BRANCH must be 'dev'.");
  process.exit(1);
}
const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

const SERVER = "Aurum-Demo";
const LOGIN = "00000001";
const HOUR = 60 * 60 * 1000;
const DAYS = 90;
const OUNCES_PER_LOT = 100;
const MARGIN_RATE = 0.01; // 1:100 leverage

// Small seeded generator (mulberry32), so every run draws the same numbers.
function createRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Position = {
  side: 1 | -1;
  lots: number;
  entry: number;
  hoursLeft: number;
};

function generateSnapshots() {
  const random = createRandom(42);
  const end = Math.floor(Date.now() / HOUR) * HOUR;
  const times: number[] = [];
  for (let t = end - DAYS * 24 * HOUR; t <= end; t += HOUR) {
    const day = new Date(t).getUTCDay();
    if (day !== 0 && day !== 6) times.push(t); // market closed at weekends
  }

  let price = 4000; // invented, not a market quote
  let balance = 10_000;
  let position: Position | null = null;

  return times.map((time, index) => {
    price += (random() - 0.5) * 12;
    const profitOf = (p: Position) =>
      (price - p.entry) * p.side * p.lots * OUNCES_PER_LOT;

    // Keep a position open over the last readings so the page has one to show.
    const nearEnd = index >= times.length - 12;
    if (position && --position.hoursLeft <= 0 && !nearEnd) {
      balance += profitOf(position);
      position = null;
    } else if (!position && (nearEnd || random() < 0.12)) {
      position = {
        side: random() < 0.5 ? 1 : -1,
        lots: 0.05 + Math.floor(random() * 4) * 0.05,
        entry: price,
        hoursLeft: 4 + Math.floor(random() * 20),
      };
    }

    const equity = balance + (position ? profitOf(position) : 0);
    const margin = position
      ? position.entry * position.lots * OUNCES_PER_LOT * MARGIN_RATE
      : 0;
    // Round first, so free margin always equals equity minus margin.
    const equityCents = Math.round(equity * 100);
    const marginCents = Math.round(margin * 100);
    return {
      balance: balance.toFixed(2),
      equity: (equityCents / 100).toFixed(2),
      margin: (marginCents / 100).toFixed(2),
      free_margin: ((equityCents - marginCents) / 100).toFixed(2),
      captured_at: new Date(time).toISOString(),
    };
  });
}

const email = process.argv[2];
if (!email) {
  console.error("Usage: npm run db:seed -- you@example.com");
  process.exit(1);
}

const sql = neon(url);
const [user] =
  await sql`SELECT id FROM neon_auth."user" WHERE lower(email) = lower(${email})`;
if (!user) {
  console.error("No Aurum user has that email on the dev database.");
  process.exit(1);
}
const snapshots = generateSnapshots();

// One transaction: the demo account is either fully replaced or left as it was.
await sql.transaction([
  sql`
    INSERT INTO trading_accounts (user_id, label, broker, server, login, mode, currency)
    VALUES (${user.id}, 'Demo gold account', 'Example Broker', ${SERVER}, ${LOGIN}, 'demo', 'USD')
    ON CONFLICT (user_id, server, login) DO NOTHING
  `,
  sql`
    DELETE FROM account_snapshots USING trading_accounts a
    WHERE account_id = a.id AND a.user_id = ${user.id} AND a.server = ${SERVER} AND a.login = ${LOGIN}
  `,
  sql`
    INSERT INTO account_snapshots
      (account_id, balance, equity, margin, free_margin, captured_at)
    SELECT a.id, s.balance, s.equity, s.margin, s.free_margin, s.captured_at
    FROM trading_accounts a,
      jsonb_to_recordset(${JSON.stringify(snapshots)}::jsonb) AS s(
        balance numeric, equity numeric, margin numeric,
        free_margin numeric, captured_at timestamptz
      )
    WHERE a.user_id = ${user.id} AND a.server = ${SERVER} AND a.login = ${LOGIN}
  `,
]);

console.log(`Seeded the demo account with ${snapshots.length} snapshots.`);
