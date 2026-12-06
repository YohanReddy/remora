import { lt, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { expireStale } from "@/ingest/run";
import { cronHandler } from "@/lib/cron";
import { expireLapsedSubscriptions } from "@/lib/payments";

export const maxDuration = 300;
export const GET = cronHandler(async () => {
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
});
