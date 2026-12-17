import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

// Load .env* files the same way Next.js does. Variables already set in the
// shell take precedence, which is how production migrations are targeted.
loadEnvConfig(process.cwd());

// Migrations need a direct connection; the pooled URL is for app queries.
const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) {
  throw new Error("DATABASE_URL_UNPOOLED is not set");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dbCredentials: { url },
  strict: true,
});
