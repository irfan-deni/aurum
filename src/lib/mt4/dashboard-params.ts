import { z } from "zod";

export const RANGES = ["7d", "30d", "90d"] as const;
export type Range = (typeof RANGES)[number];

export const RANGE_LABELS: Record<Range, string> = {
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
};

// URL input is untrusted: anything unexpected falls back to a default.
const paramsSchema = z.object({
  account: z.uuid().optional().catch(undefined),
  range: z.enum(RANGES).catch("30d"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type DashboardParams = z.infer<typeof paramsSchema>;

export function parseDashboardParams(input: unknown) {
  return paramsSchema.parse(input);
}

export function dashboardHref({ account, range, page }: DashboardParams) {
  const query = new URLSearchParams({ range });
  if (account) query.set("account", account);
  if (page > 1) query.set("page", String(page));
  return `/mt4?${query}`;
}
