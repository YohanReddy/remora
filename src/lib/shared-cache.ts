import { unstable_cache } from "next/cache";

/**
 * Seconds a shared read is served from Next's data cache before it's refetched in the background. An hour, the
 * same as the CDN keeps signed-out pages: fresher data wouldn't show for most visitors anyway, and each refetch
 * is a Data Cache write, which Vercel meters (about ten times a read).
 */
export const SHARED_REVALIDATE = 3600;

/** Bump when a cached function's result changes shape: entries outlive deployments. */
const VERSION = "1";

/**
 * Caches a database read that's the same for every visitor (counts, facets, the newest roles) across requests,
 * so signed-in renders and CDN misses stop re-running it. Never wrap anything that depends on the viewer, and
 * pass every input as an argument: arguments are part of the key.
 *
 * Results are stored as JSON, so Date fields come back as ISO strings: revive them in the caller.
 * Uses unstable_cache because Cache Components (and with it "use cache") is off in next.config.ts. Only callable
 * inside Next (pages, route handlers), not from scripts.
 */
export function shared<A extends unknown[], R>(name: string, fn: (...args: A) => Promise<R>, revalidate = SHARED_REVALIDATE) {
  return unstable_cache(fn, ["remora-shared", name, VERSION], { revalidate });
}

/** Undo JSON's Date-to-string on a cached value. */
export function reviveDate(d: Date | string): Date;
export function reviveDate(d: Date | string | null | undefined): Date | null;
export function reviveDate(d: Date | string | null | undefined) {
  return d == null ? null : new Date(d);
}
