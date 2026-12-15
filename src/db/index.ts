import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getRequestExecutionContext } from "vinext/shims/request-context";
import * as schema from "./schema";

function connect() {
  // Read on first use, not at import: on Cloudflare src/worker.ts points DATABASE_URL at Hyperdrive per request.
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Run `pnpm db:start` locally or configure Postgres.");
  const isLocal = /localhost|127\.0\.0\.1/.test(url);
  const client = postgres(url, {
    max: isLocal ? 1 : Number(process.env.DB_POOL_MAX ?? 5),
    prepare: !isLocal && !url.includes("pooler"), // PgBouncer / PGlite-server don't like prepared statements
    idle_timeout: 20,
  });
  return { client, db: drizzle(client, { schema, casing: undefined }) };
}

type Conn = ReturnType<typeof connect>;

/**
 * Cloudflare Workers can't use a socket opened while serving one request from another request, so on the Worker
 * each request gets its own client, keyed by its ExecutionContext. Through Hyperdrive that's cheap: Hyperdrive
 * keeps the real pool to Postgres. Outside a request (scripts, tests, GitHub Actions jobs) one shared client is
 * used, as before.
 */
const perRequest = new WeakMap<object, Conn>();
const g = globalThis as unknown as { __pg?: Conn };

function current(): Conn {
  const ctx = getRequestExecutionContext();
  if (!ctx) return (g.__pg ??= connect());
  let conn = perRequest.get(ctx);
  if (!conn) {
    conn = connect();
    perRequest.set(ctx, conn);
  }
  return conn;
}

/** Forwards to the current request's object, so `db` and `sqlClient` keep working as module-level imports. */
function forward<T extends object>(pick: (c: Conn) => T, shape: T): T {
  return new Proxy(shape, {
    get(_, prop) {
      const target = pick(current());
      const value = Reflect.get(target, prop, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
    apply(_, thisArg, args) {
      return Reflect.apply(pick(current()) as (...a: unknown[]) => unknown, thisArg, args);
    },
  });
}

// The proxies' targets only give them the right shape (callable for the postgres client); they're never used.
export const db: Conn["db"] = forward((c) => c.db, {} as Conn["db"]);
export const sqlClient: Conn["client"] = forward((c) => c.client, (() => {}) as unknown as Conn["client"]);
export * as t from "./schema";
