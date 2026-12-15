// Cloudflare Worker entry: vinext's request handler with Remora's edge cache in front (src/lib/edge-cache.ts).
import handler from "vinext/server/fetch-handler";
import { withEdgeCache } from "./lib/edge-cache";

export * from "vinext/server/fetch-handler";

type Ctx = { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void };
type Handler = { fetch(req: Request, env: unknown, ctx: Ctx): Promise<Response> };

type Env = { HYPERDRIVE?: { connectionString: string } };

const worker = {
  fetch(req: Request, env: Env, ctx: Ctx) {
    // With a Hyperdrive binding (production), connect through it: it keeps the pool to Postgres warm, so a fresh
    // client per request is cheap. Without one (local preview), DATABASE_URL from .dev.vars is used as is.
    if (env.HYPERDRIVE) process.env.DATABASE_URL = env.HYPERDRIVE.connectionString;
    return withEdgeCache(req, ctx, () => (handler as Handler).fetch(req, env, ctx));
  },
};

export default worker;
