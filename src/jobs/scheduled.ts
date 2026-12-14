import { lt, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { expireStale, runJobIngestion } from "@/ingest/run";
import { importYc, retryDiscovery, runDiscovery, runGeocode } from "@/ingest/startups";
import { runAlerts, runFirstAlerts } from "@/lib/alerts";
import { expireLapsedSubscriptions } from "@/lib/payments";

/**
 * The scheduled jobs. They run from GitHub Actions (.github/workflows/scheduled.yml via scripts/scheduled.ts),
 * not on Vercel, so their CPU time doesn't count against the hosting plan. The /api/cron/* routes call the same
 * functions and remain for manual runs.
 */

/**
 * The frequent work, back to back, so a scale-to-zero database (e.g. Neon) wakes once per run instead of once per job.
 * Boards with remote roles are refreshed every INGEST_REFRESH_HOURS (default 6), boards without every
 * INGEST_QUIET_REFRESH_HOURS (default 24); each run picks the boards that are due, mixed with never-fetched ones.
 */
export async function hourly() {
  // New sign-ups' first matches go out before the long ingestion run, and again after it in case it brought some.
  const firstAlerts = await runFirstAlerts();
  // Bounded by time, not count: at this concurrency runs measured 8-19 boards/s, so 150s covers ~1,200-2,800 boards.
  const jobs = await runJobIngestion({ limit: 3000, concurrency: 8, deadlineMs: 150_000 });
  const discovery = await runDiscovery({ limit: 30 });
  const discoveryRetry = await retryDiscovery({ limit: 10 });
  const geocode = await runGeocode({ limit: 20 });
  const firstAlertsAfter = await runFirstAlerts();
  return { firstAlerts, jobs, discovery, discoveryRetry, geocode, firstAlertsAfter };
}

export const startups = () => importYc();

export const alerts = () => runAlerts();

export async function maintenance() {
  const staleJobs = await expireStale();
  const lapsedSubs = await expireLapsedSubscriptions();
  // Keep the database small (free-tier friendly): 7 days after a job expires, keep only a short plain-text
  // excerpt for its "no longer available" page and drop its search vector. Old logs go after 90/30 days.
  await db.execute(sql`
    update jobs set
      description_html = '<p>' || left(trim(regexp_replace(regexp_replace(description_html, '<[^>]+>', ' ', 'g'), '[[:space:]]+', ' ', 'g')), 600) || '…</p>',
      search = null,
      content_hash = null
    where status = 'expired' and expired_at < now() - interval '7 days' and search is not null`);
  await db.delete(t.searchLogs).where(lt(t.searchLogs.createdAt, sql`now() - interval '90 days'`));
  await db.delete(t.ingestionErrors).where(lt(t.ingestionErrors.createdAt, sql`now() - interval '30 days'`));
  return { staleJobs, lapsedSubs };
}

export const SCHEDULED_JOBS = { hourly, startups, alerts, maintenance } as const;
export type ScheduledJob = keyof typeof SCHEDULED_JOBS;
