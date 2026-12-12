import { runJobIngestion } from "@/ingest/run";
import { retryDiscovery, runDiscovery, runGeocode } from "@/ingest/startups";
import { cronHandler } from "@/lib/cron";

export const maxDuration = 300;

/**
 * One scheduled run per hour does all the frequent work back to back, so a scale-to-zero database
 * (e.g. Neon) wakes once an hour instead of once per job. Boards with remote roles are refreshed every
 * INGEST_REFRESH_HOURS (default 6), boards without every INGEST_QUIET_REFRESH_HOURS (default 24); this run picks
 * the boards that are due, mixed with never-fetched ones (see interleaveDue).
 */
export const GET = cronHandler(async () => {
  // Bounded by time, not count: at this concurrency runs measured 8-19 boards/s, so 150s covers ~1,200-2,800 boards.
  const jobs = await runJobIngestion({ limit: 3000, concurrency: 8, deadlineMs: 150_000 });
  const discovery = await runDiscovery({ limit: 30 });
  const discoveryRetry = await retryDiscovery({ limit: 10 });
  const geocode = await runGeocode({ limit: 20 });
  return { jobs, discovery, discoveryRetry, geocode };
});
