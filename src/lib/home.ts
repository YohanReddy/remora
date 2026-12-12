import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { db, t } from "@/db";
import type { JobQuery } from "@/db/schema";
import { companiesByIds } from "./companies";
import { describeQuery, queryString } from "./job-query";
import { countJobsSince, getJobsByIds, jobFacets, jobsSeenSince, lastSweep, newRolesByCompany, searchJobs, type JobCard } from "./jobs";
import { categoryName } from "./format";

const DAY = 86_400_000;

/**
 * "Since your last visit": the start of the last day the user was active before today (from daily_active),
 * clamped to 30 days. First-timers and long-absent users get the last 7 days.
 */
async function lastVisit(userId: string) {
  const today = new Date().toISOString().slice(0, 10);
  const [row] = await db
    .select({ day: sql<string | null>`max(${t.dailyActive.day})::text` })
    .from(t.dailyActive)
    .where(and(eq(t.dailyActive.visitor, userId), lt(t.dailyActive.day, today)));
  const day = row?.day ?? null;
  const since = day ? new Date(`${day}T00:00:00Z`) : null;
  if (!since || Date.now() - since.getTime() > 30 * DAY) return { since: new Date(Date.now() - 7 * DAY), label: "this week" };
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - since.getTime()) / DAY);
  return { since, label: days <= 1 ? "since yesterday" : `since ${since.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}` };
}

/** Sidebar badges for the signed-in app shell. */
export async function getShellCounts(userId: string) {
  const count = (table: typeof t.savedJobs | typeof t.savedCompanies | typeof t.alerts) =>
    db.select({ n: sql<number>`count(*)::int` }).from(table).where(eq(table.userId, userId)).then(([r]) => r.n);
  const [saved, companies, alerts] = await Promise.all([count(t.savedJobs), count(t.savedCompanies), count(t.alerts)]);
  return { saved, companies, alerts };
}

export type Watch = { key: string; kind: "alert" | "search"; name: string; detail: string; href: string; fresh: number; newestAt: Date | null };

export async function getHomeData(userId: string) {
  const visit = await lastVisit(userId);
  const [alerts, searches, saved, followed, recent, [check], [valuation], facets, sweep] = await Promise.all([
    db.select({ id: t.alerts.id, name: t.alerts.name, query: t.alerts.query, companyIds: t.alerts.companyIds }).from(t.alerts).where(and(eq(t.alerts.userId, userId), eq(t.alerts.active, true))).orderBy(desc(t.alerts.createdAt)).limit(8),
    db.select({ id: t.savedSearches.id, name: t.savedSearches.name, query: t.savedSearches.query }).from(t.savedSearches).where(eq(t.savedSearches.userId, userId)).orderBy(desc(t.savedSearches.createdAt)).limit(8),
    db.select({ id: t.savedJobs.jobId, at: t.savedJobs.createdAt }).from(t.savedJobs).where(eq(t.savedJobs.userId, userId)).orderBy(desc(t.savedJobs.createdAt)),
    db.select({ id: t.savedCompanies.companyId }).from(t.savedCompanies).where(eq(t.savedCompanies.userId, userId)).orderBy(desc(t.savedCompanies.createdAt)),
    db.select({ id: t.recentViews.jobId, at: t.recentViews.viewedAt }).from(t.recentViews).where(eq(t.recentViews.userId, userId)).orderBy(desc(t.recentViews.viewedAt)).limit(5),
    db.select({ score: t.resumeChecks.score, createdAt: t.resumeChecks.createdAt }).from(t.resumeChecks).where(eq(t.resumeChecks.userId, userId)).orderBy(desc(t.resumeChecks.createdAt)).limit(1),
    db.select({ publicId: t.resumeValuations.publicId, valueUsd: t.resumeValuations.valueUsd, createdAt: t.resumeValuations.createdAt }).from(t.resumeValuations).where(eq(t.resumeValuations.userId, userId)).orderBy(desc(t.resumeValuations.createdAt)).limit(1),
    jobFacets(),
    lastSweep(),
  ]);

  // Alerts first, then saved searches that aren't the same query as an alert.
  const alertKeys = new Set(alerts.map((a) => queryString(a.query)));
  const sources: { key: string; kind: Watch["kind"]; name: string; query: JobQuery; companyIds: number[] }[] = [
    ...alerts.map((a) => ({ key: `a${a.id}`, kind: "alert" as const, name: a.name, query: a.query, companyIds: a.companyIds })),
    ...searches.filter((s) => !alertKeys.has(queryString(s.query))).map((s) => ({ key: `s${s.id}`, kind: "search" as const, name: s.name, query: s.query, companyIds: [] })),
  ].slice(0, 8);

  const savedIds = saved.slice(0, 6).map((s) => s.id);
  const followedIds = followed.map((c) => c.id);
  const [freshCounts, freshJobs, savedJobs, savedStatus, companies, freshByCompany, recentJobs, newest] = await Promise.all([
    Promise.all(sources.map((s) => countJobsSince(s.query, visit.since, s.companyIds))),
    Promise.all(sources.map((s) => jobsSeenSince(s.query, visit.since, s.companyIds, 8))),
    getJobsByIds(savedIds),
    savedIds.length ? db.select({ id: t.jobs.id, status: t.jobs.status }).from(t.jobs).where(inArray(t.jobs.id, savedIds)) : [],
    companiesByIds(followedIds),
    newRolesByCompany(followedIds, visit.since),
    getJobsByIds(recent.map((r) => r.id)),
    // With nothing to watch yet, the newest postings stand in so the feed is never empty.
    sources.length ? Promise.resolve([] as JobCard[]) : searchJobs({}, 1, 8).then((r) => r.jobs),
  ]);

  const watches: Watch[] = sources.map((s, i) => ({
    key: s.key,
    kind: s.kind,
    name: s.name,
    detail: describeQuery(s.query),
    href: `/jobs?${queryString({ ...s.query, sort: "newest" })}`,
    fresh: freshCounts[i],
    newestAt: freshJobs[i][0] ? (freshJobs[i][0].postedAt ?? freshJobs[i][0].firstSeenAt) : null,
  }));

  // One feed across every watch: newest first, each job once, tagged with the first search it matched.
  const seen = new Set<number>();
  const matches = freshJobs
    .flatMap((jobs, i) => jobs.map((job) => ({ job, via: sources[i].name })))
    .sort((a, b) => (b.job.postedAt ?? b.job.firstSeenAt).getTime() - (a.job.postedAt ?? a.job.firstSeenAt).getTime())
    .filter(({ job }) => !seen.has(job.id) && !!seen.add(job.id))
    .slice(0, 8);

  const closed = new Set(savedStatus.filter((r) => r.status !== "active").map((r) => r.id));
  const savedAt = new Map(saved.map((s) => [s.id, s.at]));
  const byId = <J extends { id: number }>(list: J[], ids: number[]) => ids.map((id) => list.find((j) => j.id === id)).filter(Boolean) as J[];

  return {
    visit,
    sweptAt: sweep?.finishedAt ?? null,
    watches,
    totalFresh: freshCounts.reduce((a, n) => a + n, 0),
    matches,
    newest,
    // The biggest fields on the market: soundings for the chart, and the sonar's blips before the user has searches of their own.
    fields: facets
      .filter((f) => f.category && f.category !== "other")
      .slice(0, 6)
      .map((f) => ({ slug: f.category!, name: categoryName(f.category) ?? f.category!, n: f.n })),
    saved: {
      total: saved.length,
      closed: closed.size,
      jobs: byId(savedJobs, savedIds).map((j) => ({ job: j, closed: closed.has(j.id), savedAt: savedAt.get(j.id)! })),
    },
    companies: companies
      .map((c) => ({ ...c, fresh: freshByCompany.get(c.id) ?? 0 }))
      .sort((a, b) => b.fresh - a.fresh || b.remoteJobs - a.remoteJobs)
      .slice(0, 6),
    followedTotal: followed.length,
    companyFresh: [...freshByCompany.values()].reduce((a, n) => a + n, 0),
    recent: byId(recentJobs, recent.map((r) => r.id)).map((j) => ({ ...j, viewedAt: recent.find((r) => r.id === j.id)!.at })),
    resume: { check: check ?? null, valuation: valuation ?? null },
  };
}

export type HomeData = Awaited<ReturnType<typeof getHomeData>>;
