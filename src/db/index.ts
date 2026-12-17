import "server-only";

import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is not set");
}

// Queries go over HTTP, which suits short serverless requests. This driver has
// no interactive transactions; use db.batch() for atomic multi-statement writes.
export const db = drizzle(url, { schema });
