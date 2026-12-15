import { and, asc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { ADAPTERS, type SourceType } from "./adapters";
import { FetchError, pool } from "./http";
import { publishBoard, refreshCompanyCounts } from "./publish";

const REFRESH_HOURS = Number(process.env.INGEST_REFRESH_HOURS ?? 6);
/** Boards with no remote job right now publish nothing, so they are checked less often. */
const QUIET_REFRESH_HOURS = Number(process.env.INGEST_QUIET_REFRESH_HOURS ?? 24);
/** Ratio of refreshes to first fetches in a run, so a large import can't hold back refreshes of live boards (or vice versa). */
const MIX = { refresh: 3, fresh: 2 };
const STALE_DAYS = 7; // a job not seen for this long is expired even if its source keeps failing
const DISABLE_AFTER_404 = 3;
/** Expired jobs are deleted after this many days, so the table only holds what is listed now. */
const PURGE_AFTER_DAYS = 1;

export type RunOptions = { limit?: number; concurrency?: number; sourceIds?: number[]; deadlineMs?: number };

/**
 * Merge boards due for a refresh with never-fetched ones, `mix.refresh` to `mix.fresh`, oldest first in each.
 * When one list runs out the other fills the rest. Runs stop at their deadline, so the order decides who waits.
 */
export function interleaveDue<T>(refresh: T[], fresh: T[], limit: number, mix = MIX): T[] {
  const out: T[] = [];
  let r = 0;
  let f = 0;
  while (out.length < limit && (r < refresh.length || f < fresh.length)) {
    for (let i = 0; i < mix.refresh && r < refresh.length && out.length < limit; i++) out.push(refresh[r++]);
    for (let i = 0; i < mix.fresh && f < fresh.length && out.length < limit; i++) out.push(fresh[f++]);
  }
  return out;
}

export async function selectDue(limit: number) {
  const dueBefore = new Date(Date.now() - REFRESH_HOURS * 3600_000);
  const quietBefore = new Date(Date.now() - QUIET_REFRESH_HOURS * 3600_000);
  const [refresh, fresh] = await Promise.all([
    db
      .select({ s: t.sources })
      .from(t.sources)
      .leftJoin(t.companies, eq(t.companies.id, t.sources.companyId))
      .where(
        and(
          eq(t.sources.enabled, true),
          or(
            lt(t.sources.lastRunAt, quietBefore),
            and(lt(t.sources.lastRunAt, dueBefore), or(isNull(t.companies.id), sql`${t.companies.remoteJobs} > 0`)),
          ),
        ),
      )
      .orderBy(asc(t.sources.lastRunAt), asc(t.sources.id))
      .limit(limit),
    db
      .select({ s: t.sources })
      .from(t.sources)
      .where(and(eq(t.sources.enabled, true), isNull(t.sources.lastRunAt)))
      .orderBy(asc(t.sources.id))
      .limit(limit),
  ]);
  return interleaveDue(refresh.map((r) => r.s), fresh.map((r) => r.s), limit);
}

/** Refresh due boards (or exactly `sourceIds`) until `limit` boards or `deadlineMs`, whichever comes first. */
export async function runJobIngestion(opts: RunOptions = {}) {
  const { limit = 150, concurrency = 8, deadlineMs = 240_000 } = opts;
  const started = Date.now();
  const [run] = await db.insert(t.ingestionRuns).values({ kind: "jobs" }).returning();

  const due = opts.sourceIds?.length
    ? await db.select().from(t.sources).where(inArray(t.sources.id, opts.sourceIds)).orderBy(asc(t.sources.id)).limit(limit)
    : await selectDue(limit);

  const totals = { sourcesTotal: 0, sourcesFailed: 0, fetched: 0, inserted: 0, updated: 0, expired: 0, rejected: 0 };

  await pool(due, concurrency, async (source) => {
    if (Date.now() - started > deadlineMs) return; // leave remaining sources for the next run
    totals.sourcesTotal++;
    const runStart = new Date();
    const adapter = ADAPTERS[source.type as SourceType];
    if (!adapter) return;
    try {
      const described = new Set(
        (await db
          .select({ id: t.jobs.sourceJobId })
          .from(t.jobs)
          .where(and(eq(t.jobs.sourceId, source.id), eq(t.jobs.status, "active"), sql`${t.jobs.descriptionHtml} is not null`))
        ).map((r) => r.id),
      );
      const board = await adapter.fetchBoard(source.token, { described });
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
  await purgeExpired();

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

/** Delete jobs that expired more than PURGE_AFTER_DAYS ago; saved and recent views cascade. */
export async function purgeExpired() {
  const cutoff = new Date(Date.now() - PURGE_AFTER_DAYS * 86400_000);
  const rows = await db
    .delete(t.jobs)
    .where(and(eq(t.jobs.status, "expired"), lt(t.jobs.expiredAt, cutoff)))
    .returning({ id: t.jobs.id });
  return rows.length;
}
