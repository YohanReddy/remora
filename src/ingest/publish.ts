import { and, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db, t } from "@/db";
import { fingerprint, normalizePosting, publicId, type NormalizedJob, type RawPosting } from "./normalize";

export const REMOTE_ONLY = process.env.INGEST_INCLUDE_ONSITE !== "true";

const validJob = z.object({
  sourceJobId: z.string().min(1).max(200),
  title: z.string().min(2).max(300),
  applyUrl: z.string().url().refine((u) => /^https?:\/\//.test(u), "must be http(s)"),
});

export type PublishStats = { fetched: number; kept: number; inserted: number; updated: number; expired: number; rejected: number; anomaly: string | null };

type SourceRow = typeof t.sources.$inferSelect;

/**
 * Decide whether a fetch result looks broken (e.g. the board returned an empty or truncated list).
 * When anomalous we still upsert what we got, but we do NOT expire missing jobs.
 */
export function detectAnomaly(prevCount: number, fetched: number): string | null {
  if (prevCount >= 5 && fetched === 0) return `board returned 0 postings (previously ${prevCount})`;
  if (prevCount >= 20 && fetched < prevCount * 0.3) return `posting count dropped ${prevCount} → ${fetched}`;
  return null;
}

/** Normalize + validate + dedupe within a board. Pure (no DB) – unit tested. */
export function prepareBoard(companyId: number, postings: RawPosting[], remoteOnly = REMOTE_ONLY) {
  const rejected: { sourceJobId: string; reason: string }[] = [];
  const seenFp = new Set<string>();
  const seenId = new Set<string>();
  const jobs: (NormalizedJob & { fingerprint: string })[] = [];
  let allTypes = 0;
  for (const p of postings) {
    const check = validJob.safeParse({ sourceJobId: String(p.sourceJobId ?? ""), title: p.title, applyUrl: p.applyUrl });
    if (!check.success) {
      rejected.push({ sourceJobId: String(p.sourceJobId ?? "?"), reason: check.error.issues.map((i) => `${i.path}: ${i.message}`).join("; ") });
      continue;
    }
    let n: NormalizedJob;
    try {
      n = normalizePosting(p);
    } catch (e) {
      rejected.push({ sourceJobId: String(p.sourceJobId), reason: `normalize: ${(e as Error).message}` });
      continue;
    }
    if (seenId.has(n.sourceJobId)) continue;
    seenId.add(n.sourceJobId);
    allTypes++;
    if (remoteOnly && n.remoteType === "onsite") continue;
    const fp = fingerprint(companyId, n.title, n.locationRaw);
    if (seenFp.has(fp)) continue; // same title + same location posted twice on one board
    seenFp.add(fp);
    jobs.push({ ...n, fingerprint: fp });
  }
  return { jobs, rejected, allTypes };
}

/** Atomically publish one board's postings. A thrown error rolls everything back. */
export async function publishBoard(source: SourceRow, postings: RawPosting[], runStart: Date, runId: number): Promise<PublishStats> {
  if (!source.companyId) throw new Error(`source ${source.id} has no company`);
  const companyId = source.companyId;
  const { jobs, rejected, allTypes } = prepareBoard(companyId, postings);
  const anomaly = detectAnomaly(source.lastJobCount, postings.length);

  // Cross-source dedupe: if another source already has this exact role active for this company, keep the existing one.
  let dupes = new Set<string>();
  if (jobs.length) {
    const fps = jobs.map((j) => j.fingerprint);
    const rows = await db
      .select({ fp: t.jobs.fingerprint })
      .from(t.jobs)
      .where(and(eq(t.jobs.companyId, companyId), eq(t.jobs.status, "active"), ne(t.jobs.source, source.type), inArray(t.jobs.fingerprint, fps)));
    dupes = new Set(rows.map((r) => r.fp));
  }
  const toWrite = jobs.filter((j) => !dupes.has(j.fingerprint));

  const stats: PublishStats = { fetched: postings.length, kept: toWrite.length, inserted: 0, updated: 0, expired: 0, rejected: rejected.length, anomaly };

  await db.transaction(async (tx) => {
    const now = new Date();
    for (let i = 0; i < toWrite.length; i += 200) {
      const chunk = toWrite.slice(i, i + 200).map((j) => ({
        ...j,
        publicId: publicId(source.type, j.sourceJobId),
        companyId,
        sourceId: source.id,
        source: source.type,
        status: "active",
        lastSeenAt: now,
        updatedAt: now,
        expiredAt: null,
      }));
      const res = await tx
        .insert(t.jobs)
        .values(chunk)
        .onConflictDoUpdate({
          target: [t.jobs.source, t.jobs.sourceJobId],
          set: {
            title: sql`excluded.title`,
            slug: sql`excluded.slug`,
            fingerprint: sql`excluded.fingerprint`,
            descriptionHtml: sql`excluded.description_html`,
            descriptionText: sql`excluded.description_text`,
            applyUrl: sql`excluded.apply_url`,
            canonicalUrl: sql`excluded.canonical_url`,
            locationRaw: sql`excluded.location_raw`,
            countries: sql`excluded.countries`,
            remoteType: sql`excluded.remote_type`,
            remoteScope: sql`excluded.remote_scope`,
            remoteRegions: sql`excluded.remote_regions`,
            employmentType: sql`excluded.employment_type`,
            experienceLevel: sql`excluded.experience_level`,
            department: sql`excluded.department`,
            category: sql`excluded.category`,
            skills: sql`excluded.skills`,
            salaryMin: sql`excluded.salary_min`,
            salaryMax: sql`excluded.salary_max`,
            salaryCurrency: sql`excluded.salary_currency`,
            salaryPeriod: sql`excluded.salary_period`,
            salaryUsdMin: sql`excluded.salary_usd_min`,
            postedAt: sql`coalesce(${t.jobs.postedAt}, excluded.posted_at)`,
            sourceId: sql`excluded.source_id`,
            status: sql`'active'`,
            expiredAt: sql`null`,
            lastSeenAt: sql`excluded.last_seen_at`,
            updatedAt: sql`excluded.updated_at`,
          },
        })
        .returning({ inserted: sql<boolean>`(xmax = 0)` });
      for (const r of res) {
        if (r.inserted) stats.inserted++;
        else stats.updated++;
      }
    }

    if (!anomaly) {
      const expired = await tx
        .update(t.jobs)
        .set({ status: "expired", expiredAt: now, updatedAt: now })
        .where(and(eq(t.jobs.sourceId, source.id), eq(t.jobs.status, "active"), lt(t.jobs.lastSeenAt, runStart)))
        .returning({ id: t.jobs.id });
      stats.expired = expired.length;
    }

    await refreshCompanyCounts(tx, companyId, allTypes);

    await tx
      .update(t.sources)
      .set({
        lastRunAt: now,
        lastSuccessAt: now,
        lastJobCount: anomaly ? source.lastJobCount : postings.length,
        consecutiveFailures: 0,
        totalRuns: sql`${t.sources.totalRuns} + 1`,
        lastError: anomaly,
      })
      .where(eq(t.sources.id, source.id));

    if (rejected.length || anomaly) {
      await tx.insert(t.ingestionErrors).values([
        ...(anomaly ? [{ runId, sourceId: source.id, stage: "validate", message: `anomaly: ${anomaly}; expiry skipped` }] : []),
        ...rejected.slice(0, 20).map((r) => ({ runId, sourceId: source.id, stage: "validate", message: r.reason, payload: { sourceJobId: r.sourceJobId } })),
      ]);
    }
  });

  return stats;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function refreshCompanyCounts(tx: Tx | typeof db, companyId: number, totalOpen?: number) {
  const [{ remote }] = await tx
    .select({ remote: sql<number>`count(*)::int` })
    .from(t.jobs)
    .where(and(eq(t.jobs.companyId, companyId), eq(t.jobs.status, "active")));
  await tx
    .update(t.companies)
    .set({
      remoteJobs: remote,
      ...(totalOpen !== undefined ? { openJobs: totalOpen } : {}),
      isHiring: (totalOpen ?? remote) > 0,
      lastVerifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(t.companies.id, companyId));
}
