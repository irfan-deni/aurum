// The names of automatic prices, shared by the server and the forms.

export const GOLD = "gold";

// Luno uses ticker codes; these are the names people know.
const COIN_NAMES: Record<string, string> = {
  XBT: "Bitcoin",
  ETH: "Ethereum",
  XRP: "XRP",
  SOL: "Solana",
  ADA: "Cardano",
  BNB: "BNB",
  LTC: "Litecoin",
  BCH: "Bitcoin Cash",
  DOGE: "Dogecoin",
  DOT: "Polkadot",
  LINK: "Chainlink",
  AVAX: "Avalanche",
  ATOM: "Cosmos",
  UNI: "Uniswap",
  XLM: "Stellar",
  TRX: "Tron",
  NEAR: "Near",
  ALGO: "Algorand",
  POL: "Polygon",
  PAXG: "Pax Gold",
};

export const coinOf = (source: string) => source.replace(/MYR$/, "");

export function coinName(code: string) {
  return COIN_NAMES[code] ?? code;
}

export function sourceLabel(source: string) {
  return source === GOLD
    ? "Gold, Bank Negara"
    : `${coinName(coinOf(source))}, Luno`;
}

// The unit an automatic price is for. People write BTC, not Luno's XBT.
export function sourceUnit(source: string) {
  if (source === GOLD) return "g";
  const code = coinOf(source);
  return code === "XBT" ? "BTC" : code;
}

export function unitMatches(source: string, unitLabel: string | null) {
  if (!unitLabel) return true;
  const unit = unitLabel.trim().toLowerCase();
  if (source === GOLD) return ["g", "gram", "grams", "gm"].includes(unit);
  const code = coinOf(source);
  return [code, sourceUnit(source), coinName(code)].some(
    (name) => name.toLowerCase() === unit,
  );
}
