import { defineConfig } from "drizzle-kit";

// Use DATABASE_URL from the environment if set (e.g. `node --env-file=.env.production.local ...`), else .env.local.
if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile(".env.local");
  } catch {}
}

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
