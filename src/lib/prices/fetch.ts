import "server-only";

import { parseCoins, parseGold, type Price } from "./parse";

// Tests may point these at a local stand-in, but only with the dev database.
const override = (name: string) =>
  process.env.NEON_BRANCH === "dev" ? process.env[name] : undefined;
export const lunoUrl = () => override("LUNO_API_URL") ?? "https://api.luno.com";
const bnmUrl = () => override("BNM_API_URL") ?? "https://api.bnm.gov.my";

const TIMEOUT_MS = 3000;

async function getJson(url: string, headers?: HeadersInit): Promise<unknown> {
  const response = await fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return response.json();
}

export const FEEDS = {
  gold: async (): Promise<Price[]> => [
    parseGold(
      await getJson(`${bnmUrl()}/public/kijang-emas`, {
        Accept: "application/vnd.BNM.API.v1+json",
      }),
    ),
  ],
  coins: async (): Promise<Price[]> =>
    parseCoins(await getJson(`${lunoUrl()}/api/1/tickers`)),
};
export type Feed = keyof typeof FEEDS;
