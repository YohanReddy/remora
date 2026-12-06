import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. Run `pnpm db:start` locally or configure Postgres.");

const isLocal = /localhost|127\.0\.0\.1/.test(url);

// Reuse one pool across hot reloads / Fluid Compute invocations.
const g = globalThis as unknown as { __pg?: ReturnType<typeof postgres> };
const client =
  g.__pg ??
  postgres(url, {
    max: isLocal ? 1 : Number(process.env.DB_POOL_MAX ?? 5),
    prepare: !isLocal && !url.includes("pooler"), // PgBouncer / PGlite-server don't like prepared statements
    idle_timeout: 20,
  });
if (process.env.NODE_ENV !== "production") g.__pg = client;

export const db = drizzle(client, { schema, casing: undefined });
export const sqlClient = client;
export * as t from "./schema";
