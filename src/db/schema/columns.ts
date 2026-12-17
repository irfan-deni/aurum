import { numeric } from "drizzle-orm/pg-core";

// Exact decimals. Drizzle returns these as strings to avoid float rounding.
export const money = (name: string) =>
  numeric(name, { precision: 18, scale: 2 });
export const price = (name: string) =>
  numeric(name, { precision: 18, scale: 6 });
export const lots = (name: string) =>
  numeric(name, { precision: 12, scale: 2 });
