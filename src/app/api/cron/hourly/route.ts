import { runJobIngestion } from "@/ingest/run";
import { retryDiscovery, runDiscovery, runGeocode } from "@/ingest/startups";
import { cronHandler } from "@/lib/cron";

export const maxDuration = 300;

/**
 * One scheduled run per hour does all the frequent work back to back, so a scale-to-zero database
 * (e.g. Neon) wakes once an hour instead of once per job. Each board is still refreshed every
 * INGEST_REFRESH_HOURS (default 6); this run picks the boards that are due.
 */
export const GET = cronHandler(async () => {
  const jobs = await runJobIngestion({ limit: 250, concurrency: 8, deadlineMs: 150_000 });
  const discovery = await runDiscovery({ limit: 30 });
  const discoveryRetry = await retryDiscovery({ limit: 10 });
  const geocode = await runGeocode({ limit: 20 });
  return { jobs, discovery, discoveryRetry, geocode };
});
