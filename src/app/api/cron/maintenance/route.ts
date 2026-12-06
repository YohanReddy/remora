import { lt, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { expireStale } from "@/ingest/run";
import { cronHandler } from "@/lib/cron";
import { expireLapsedSubscriptions } from "@/lib/payments";

export const maxDuration = 300;
export const GET = cronHandler(async () => {
  const staleJobs = await expireStale();
  const lapsedSubs = await expireLapsedSubscriptions();
  // Keep operational tables small: drop expired job bodies after 30 days, old logs after 90.
  await db.execute(sql`update jobs set description_html = null, description_text = left(description_text, 1000) where status = 'expired' and expired_at < now() - interval '30 days' and description_html is not null`);
  await db.delete(t.searchLogs).where(lt(t.searchLogs.createdAt, sql`now() - interval '90 days'`));
  await db.delete(t.ingestionErrors).where(lt(t.ingestionErrors.createdAt, sql`now() - interval '30 days'`));
  return { staleJobs, lapsedSubs };
});
