import { z } from "zod";

export const RANGES = ["7d", "30d", "90d"] as const;
export type Range = (typeof RANGES)[number];

export const RANGE_LABELS: Record<Range, string> = {
  "7d": "7 days",
  "30d": "30 days",
  "90d": "90 days",
};

// URL input is untrusted: anything unexpected falls back to 30 days.
export const rangeSchema = z.enum(RANGES).catch("30d");
