import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { ADAPTERS, type SourceType } from "./adapters";
import { FetchError, pool } from "./http";
import { publishBoard, refreshCompanyCounts } from "./publish";

const REFRESH_HOURS = Number(process.env.INGEST_REFRESH_HOURS ?? 6);
const STALE_DAYS = 7; // a job not seen for this long is expired even if its source keeps failing
const DISABLE_AFTER_404 = 3;

export type RunOptions = { limit?: number; concurrency?: number; sourceIds?: number[]; deadlineMs?: number };

export async function runJobIngestion(opts: RunOptions = {}) {
  const { limit = 150, concurrency = 8, deadlineMs = 240_000 } = opts;
  const started = Date.now();
  const [run] = await db.insert(t.ingestionRuns).values({ kind: "jobs" }).returning();

  const dueBefore = new Date(Date.now() - REFRESH_HOURS * 3600_000);
  const due = await db
    .select()
    .from(t.sources)
    .where(
      opts.sourceIds?.length
        ? inArray(t.sources.id, opts.sourceIds)
        : and(eq(t.sources.enabled, true), or(isNull(t.sources.lastRunAt), lt(t.sources.lastRunAt, dueBefore))),
    )
    .orderBy(sql`${t.sources.lastRunAt} asc nulls first`, asc(t.sources.id))
    .limit(limit);

  const totals = { sourcesTotal: 0, sourcesFailed: 0, fetched: 0, inserted: 0, updated: 0, expired: 0, rejected: 0 };

  await pool(due, concurrency, async (source) => {
    if (Date.now() - started > deadlineMs) return; // leave remaining sources for the next run
    totals.sourcesTotal++;
    const runStart = new Date();
    const adapter = ADAPTERS[source.type as SourceType];
    if (!adapter) return;
    try {
      const board = await adapter.fetchBoard(source.token);
      const s = await publishBoard(source, board.postings, runStart, run.id);
      totals.fetched += s.fetched;
      totals.inserted += s.inserted;
      totals.updated += s.updated;
      totals.expired += s.expired;
      totals.rejected += s.rejected;
    } catch (e) {
      totals.sourcesFailed++;
      await recordFailure(source, e, run.id);
    }
  });

  totals.expired += await expireStale();

  const status = totals.sourcesTotal === 0 ? "success" : totals.sourcesFailed === 0 ? "success" : totals.sourcesFailed === totals.sourcesTotal ? "failed" : "partial";
  await db
    .update(t.ingestionRuns)
    .set({ ...totals, status, finishedAt: new Date() })
    .where(eq(t.ingestionRuns.id, run.id));
  return { runId: run.id, status, ...totals, durationMs: Date.now() - started };
}

async function recordFailure(source: typeof t.sources.$inferSelect, e: unknown, runId: number) {
  const msg = e instanceof Error ? e.message : String(e);
  const is404 = e instanceof FetchError && e.status === 404;
  const failures = source.consecutiveFailures + 1;
  const disable = is404 && failures >= DISABLE_AFTER_404;
  await db.transaction(async (tx) => {
    await tx
      .update(t.sources)
      .set({
        lastRunAt: new Date(),
        consecutiveFailures: failures,
        totalRuns: sql`${t.sources.totalRuns} + 1`,
        totalFailures: sql`${t.sources.totalFailures} + 1`,
        lastError: msg.slice(0, 500),
        enabled: disable ? false : source.enabled,
      })
      .where(eq(t.sources.id, source.id));
    await tx.insert(t.ingestionErrors).values({ runId, sourceId: source.id, stage: "fetch", message: msg.slice(0, 1000) });
    // Board is gone: its jobs are no longer listed anywhere, expire them now.
    if (disable) {
      await tx
        .update(t.jobs)
        .set({ status: "expired", expiredAt: new Date() })
        .where(and(eq(t.jobs.sourceId, source.id), eq(t.jobs.status, "active")));
      if (source.companyId) await refreshCompanyCounts(tx, source.companyId, 0);
    }
  });
}

/** Safety net: never leave a job active if nobody has seen it for STALE_DAYS. */
export async function expireStale() {
  const cutoff = new Date(Date.now() - STALE_DAYS * 86400_000);
  const rows = await db
    .update(t.jobs)
    .set({ status: "expired", expiredAt: new Date() })
    .where(and(eq(t.jobs.status, "active"), lt(t.jobs.lastSeenAt, cutoff)))
    .returning({ companyId: t.jobs.companyId });
  for (const id of new Set(rows.map((r) => r.companyId))) await refreshCompanyCounts(db, id);
  return rows.length;
}
