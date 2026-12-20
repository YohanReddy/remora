import { and, desc, eq, gte, ilike, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db, t } from "@/db";
import type { JobQuery } from "@/db/schema";
import type { Entitlements } from "./entitlements";
import { htmlToText } from "@/ingest/normalize";
import { reviveDate, shared } from "./shared-cache";
import { REGION_COUNTRIES } from "./geo";
import { REGION_BY_SLUG, SEGMENT_BY_SLUG, type Segment } from "./taxonomy";

export const PAGE_SIZE = 30;
export const PREVIEW_CHARS = 700;

export type JobCard = {
  id: number;
  publicId: string;
  slug: string;
  title: string;
  locationRaw: string | null;
  countries: string[];
  remoteType: string;
  remoteScope: string | null;
  employmentType: string | null;
  experienceLevel: string | null;
  category: string | null;
  department: string | null;
  skills: string[];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  postedAt: Date | null;
  firstSeenAt: Date;
  lastSeenAt: Date;
  company: { name: string; slug: string; logoUrl: string | null; domain: string | null };
};

const cardColumns = {
  id: t.jobs.id,
  publicId: t.jobs.publicId,
  slug: t.jobs.slug,
  title: t.jobs.title,
  locationRaw: t.jobs.locationRaw,
  countries: t.jobs.countries,
  remoteType: t.jobs.remoteType,
  remoteScope: t.jobs.remoteScope,
  employmentType: t.jobs.employmentType,
  experienceLevel: t.jobs.experienceLevel,
  category: t.jobs.category,
  department: t.jobs.department,
  skills: t.jobs.skills,
  salaryMin: t.jobs.salaryMin,
  salaryMax: t.jobs.salaryMax,
  salaryCurrency: t.jobs.salaryCurrency,
  salaryPeriod: t.jobs.salaryPeriod,
  postedAt: t.jobs.postedAt,
  firstSeenAt: t.jobs.firstSeenAt,
  lastSeenAt: t.jobs.lastSeenAt,
  company: { name: t.companies.name, slug: t.companies.slug, logoUrl: t.companies.logoUrl, domain: t.companies.domain },
};

/** A JobCard read back from the shared cache, with its dates restored. */
const reviveCard = (j: JobCard): JobCard => ({ ...j, postedAt: reviveDate(j.postedAt), firstSeenAt: reviveDate(j.firstSeenAt), lastSeenAt: reviveDate(j.lastSeenAt) });

/** Filters only premium members may apply (enforced here, not just hidden in the UI). */
export const ADVANCED_FILTERS = ["minSalary", "skill", "department"] as const;

export function parseJobQuery(sp: Record<string, string | string[] | undefined>): JobQuery {
  const g = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const minSalary = Number(g("minSalary"));
  return {
    q: g("q")?.slice(0, 120),
    category: g("category"),
    country: g("country")?.toUpperCase().slice(0, 2),
    worldwide: g("worldwide") === "1" || undefined,
    level: g("level"),
    type: g("type"),
    department: g("department")?.slice(0, 60),
    skill: g("skill"),
    minSalary: Number.isFinite(minSalary) && minSalary > 0 ? minSalary : undefined,
    posted: ["24h", "7d", "30d"].includes(g("posted") ?? "") ? g("posted") : undefined,
    company: g("company"),
    region: REGION_BY_SLUG.has(g("region") ?? "") ? g("region") : undefined,
    segment: SEGMENT_BY_SLUG.has(g("segment") ?? "") ? g("segment") : undefined,
    sort: ["newest", "salary", "relevance"].includes(g("sort") ?? "") ? g("sort") : undefined,
  };
}

/** Drop filters the viewer isn't entitled to. Returns the effective query + what was stripped. */
export function enforceQuery(q: JobQuery, ent: Pick<Entitlements, "features">) {
  if (ent.features.advancedFilters) return { query: q, stripped: [] as string[] };
  const query = { ...q };
  const stripped: string[] = [];
  for (const k of ADVANCED_FILTERS) {
    if (query[k] !== undefined) {
      stripped.push(k);
      delete query[k];
    }
  }
  if (query.sort === "salary") {
    stripped.push("sort");
    query.sort = undefined;
  }
  return { query, stripped };
}

/** Jobs a person anywhere in the region can apply to: open worldwide, or to any of its countries. */
export function regionWhere(region: string): SQL {
  const codes = REGION_COUNTRIES[region] ?? [];
  if (!codes.length) return sql`false`;
  return or(eq(t.jobs.remoteScope, "worldwide"), sql`${t.jobs.countries} && array[${sql.join(codes.map((c) => sql`${c}`), sql`, `)}]::text[]`)!;
}

/** The company condition for a segment. Needs t.companies joined. */
export function segmentWhere(seg: Segment | undefined): SQL {
  if (!seg) return sql`false`;
  const m = seg.match;
  if ("yc" in m) return isNotNull(t.companies.batch);
  if ("stage" in m) return eq(t.companies.stage, m.stage);
  if ("industry" in m) return eq(t.companies.industry, m.industry);
  return sql`${t.companies.teamSize} between 1 and ${m.maxTeam}`;
}

function where(q: JobQuery): SQL {
  const c: SQL[] = [eq(t.jobs.status, "active")];
  c.push(eq(t.jobs.remoteType, "remote"));
  if (q.q) c.push(sql`${t.jobs.search} @@ websearch_to_tsquery('english', ${q.q})`);
  if (q.category) c.push(eq(t.jobs.category, q.category));
  if (q.level) c.push(q.level === "mid" ? or(eq(t.jobs.experienceLevel, "mid"), isNull(t.jobs.experienceLevel))! : eq(t.jobs.experienceLevel, q.level));
  if (q.type) c.push(eq(t.jobs.employmentType, q.type));
  if (q.department) c.push(ilike(t.jobs.department, `%${q.department.replace(/[%_]/g, "")}%`));
  if (q.skill) c.push(sql`${q.skill} = any(${t.jobs.skills})`);
  if (q.worldwide) c.push(eq(t.jobs.remoteScope, "worldwide"));
  if (q.country) c.push(or(eq(t.jobs.remoteScope, "worldwide"), sql`${q.country} = any(${t.jobs.countries})`)!);
  if (q.minSalary) c.push(gte(t.jobs.salaryUsdMin, q.minSalary));
  if (q.posted) {
    const hours = q.posted === "24h" ? 24 : q.posted === "7d" ? 168 : 720;
    c.push(sql`coalesce(${t.jobs.postedAt}, ${t.jobs.firstSeenAt}) >= now() - make_interval(hours => ${hours})`);
  }
  if (q.company) c.push(eq(t.companies.slug, q.company));
  if (q.region) c.push(regionWhere(q.region));
  if (q.segment) c.push(segmentWhere(SEGMENT_BY_SLUG.get(q.segment)));
  return and(...c)!;
}

export async function searchJobs(q: JobQuery, page = 1, pageSize = PAGE_SIZE) {
  const w = where(q);
  const order =
    q.sort === "salary"
      ? [sql`${t.jobs.salaryUsdMin} desc nulls last`, desc(t.jobs.id)]
      : q.q && q.sort !== "newest"
        ? // Text rank, halved for every ~2 months since posting, so a years-old listing that happens to match well
          // doesn't outrank this week's roles.
          [sql`ts_rank(${t.jobs.search}, websearch_to_tsquery('english', ${q.q})) / (1 + greatest(0, extract(epoch from now() - coalesce(${t.jobs.postedAt}, ${t.jobs.firstSeenAt}))) / ${60 * 86400}) desc`, sql`coalesce(${t.jobs.postedAt}, ${t.jobs.firstSeenAt}) desc`]
        : [sql`coalesce(${t.jobs.postedAt}, ${t.jobs.firstSeenAt}) desc`, desc(t.jobs.id)];

  const [rows, [{ total }]] = await Promise.all([
    db
      .select(cardColumns)
      .from(t.jobs)
      .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
      .where(w)
      .orderBy(...order)
      .limit(pageSize)
      .offset((Math.max(1, page) - 1) * pageSize),
    db.select({ total: sql<number>`count(*)::int` }).from(t.jobs).innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId)).where(w),
  ]);
  return { jobs: rows as JobCard[], total, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** New jobs matching a query since a given job id (alerts). */
export async function jobsSince(q: JobQuery, afterId: number, companyIds: number[] = [], limit = 15) {
  const conds = [where(q), sql`${t.jobs.id} > ${afterId}`];
  if (companyIds.length) conds.push(inArray(t.jobs.companyId, companyIds));
  return (await db
    .select(cardColumns)
    .from(t.jobs)
    .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
    .where(and(...conds))
    .orderBy(desc(t.jobs.id))
    .limit(limit)) as JobCard[];
}

export async function countJobs(q: JobQuery) {
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(t.jobs)
    .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
    .where(where(q));
  return total;
}

/** A listing posted longer ago than this is "old": still on the company's board, but often an evergreen or forgotten post. */
export const STALE_DAYS = 120;
/** True when a listing was posted more than STALE_DAYS ago. */
export const isStale = (posted: Date | string, now = Date.now()) => now - new Date(posted).getTime() > STALE_DAYS * 86_400_000;

/** When a job went up: the company's posting date, else when Remora first saw it. Bulk-importing a new board doesn't make its old jobs "new". */
const postedOrSeen = sql<Date>`coalesce(${t.jobs.postedAt}, ${t.jobs.firstSeenAt})`;
/** `postedOrSeen >= since`. A raw SQL expression has no column type for drizzle to encode a Date with, so pass an ISO string. */
export const postedOrSeenSince = (since: Date) => sql`${postedOrSeen} >= ${since.toISOString()}::timestamptz`;

/** Open jobs matching a query posted at or after `since`: the "new since your last visit" count. */
export async function countJobsSince(q: JobQuery, since: Date, companyIds: number[] = []) {
  const conds = [where(q), postedOrSeenSince(since)];
  if (companyIds.length) conds.push(inArray(t.jobs.companyId, companyIds));
  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(t.jobs)
    .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
    .where(and(...conds));
  return total;
}

/** Newest open jobs matching a query posted at or after `since`. */
export async function jobsSeenSince(q: JobQuery, since: Date, companyIds: number[] = [], limit = 8) {
  const conds = [where(q), postedOrSeenSince(since)];
  if (companyIds.length) conds.push(inArray(t.jobs.companyId, companyIds));
  return (await db
    .select(cardColumns)
    .from(t.jobs)
    .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
    .where(and(...conds))
    .orderBy(desc(postedOrSeen), desc(t.jobs.id))
    .limit(limit)) as JobCard[];
}

/** Per company: open remote roles posted at or after `since`. */
export async function newRolesByCompany(companyIds: number[], since: Date) {
  if (!companyIds.length) return new Map<number, number>();
  const rows = await db
    .select({ companyId: t.jobs.companyId, n: sql<number>`count(*)::int` })
    .from(t.jobs)
    .where(and(eq(t.jobs.status, "active"), eq(t.jobs.remoteType, "remote"), inArray(t.jobs.companyId, companyIds), postedOrSeenSince(since)))
    .groupBy(t.jobs.companyId);
  return new Map(rows.map((r) => [r.companyId, r.n]));
}

export async function getJobsByIds(ids: number[]) {
  if (!ids.length) return [];
  return (await db
    .select(cardColumns)
    .from(t.jobs)
    .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
    .where(inArray(t.jobs.id, ids))) as JobCard[];
}

/**
 * Full job for the detail page. The apply URL and full description are only returned when entitled,
 * so they never reach the client for free users.
 */
export async function getJob(publicId: string, ent: Pick<Entitlements, "features">) {
  const [row] = await db
    .select({
      ...cardColumns,
      companyId: t.jobs.companyId,
      status: t.jobs.status,
      expiredAt: t.jobs.expiredAt,
      descriptionHtml: t.jobs.descriptionHtml,
      applyUrl: t.jobs.applyUrl,
      source: t.jobs.source,
      remoteRegions: t.jobs.remoteRegions,
      companyFull: {
        oneLiner: t.companies.oneLiner,
        hqCity: t.companies.hqCity,
        hqCountry: t.companies.hqCountry,
        countryCode: t.companies.countryCode,
        teamSize: t.companies.teamSize,
        industry: t.companies.industry,
        batch: t.companies.batch,
        remoteJobs: t.companies.remoteJobs,
        website: t.companies.website,
      },
    })
    .from(t.jobs)
    .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
    .where(eq(t.jobs.publicId, publicId))
    .limit(1);
  if (!row) return null;
  const { descriptionHtml, applyUrl, ...rest } = row;
  const descriptionText = descriptionHtml ? htmlToText(descriptionHtml) : "";
  const full = ent.features.fullDescriptions;
  const preview = (descriptionText ?? "").slice(0, PREVIEW_CHARS);
  return {
    ...rest,
    descriptionHtml: full ? descriptionHtml : null,
    descriptionPreview: preview + ((descriptionText?.length ?? 0) > PREVIEW_CHARS ? "…" : ""),
    descriptionTruncated: !full && (descriptionText?.length ?? 0) > PREVIEW_CHARS,
    applyUrl: ent.features.applyLinks && row.status === "active" ? applyUrl : null,
  };
}

const similarWhere = (category: string | null) =>
  and(eq(t.jobs.status, "active"), category ? eq(t.jobs.category, category) : isNotNull(t.jobs.id), eq(t.jobs.remoteType, "remote"), postedOrSeenSince(new Date(Date.now() - STALE_DAYS * 86_400_000)));

/**
 * The newest live remote roles in a category: the same for every job page in it, so it's shared. 12 is plenty:
 * similarJobs drops at most (same-company roles + 1) of these and needs the rest of its 6, so 7 always suffice,
 * and a short list keeps each Data Cache read to a couple of 8 KB units.
 */
const recentInCategory = shared("recent-in-category", async (category: string | null) =>
  (await db.select(cardColumns).from(t.jobs).innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId)).where(similarWhere(category)).orderBy(desc(t.jobs.firstSeenAt), desc(t.jobs.id)).limit(12)) as JobCard[],
);

/** Roles like this one: the same company's first, then the newest in its category. */
export async function similarJobs(job: { id: number; category: string | null; companyId: number }, limit = 6) {
  const [sameCompany, recent] = await Promise.all([
    db
      .select(cardColumns)
      .from(t.jobs)
      .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
      .where(and(similarWhere(job.category), eq(t.jobs.companyId, job.companyId), sql`${t.jobs.id} <> ${job.id}`))
      .orderBy(desc(t.jobs.firstSeenAt), desc(t.jobs.id))
      .limit(limit) as Promise<JobCard[]>,
    recentInCategory(job.category),
  ]);
  if (sameCompany.length >= limit) return sameCompany;
  // Fewer than `limit` from this company means sameCompany holds all of them, so dropping those ids from the
  // shared list drops every same-company role: the rest are other companies', newest first, as before.
  const taken = new Set([job.id, ...sameCompany.map((j) => j.id)]);
  const others = recent.filter((j) => !taken.has(j.id)).slice(0, limit - sameCompany.length).map(reviveCard);
  return [...sameCompany, ...others];
}

export const jobFacets = shared("job-facets", async () => {
  const rows = await db
    .select({ category: t.jobs.category, n: sql<number>`count(*)::int` })
    .from(t.jobs)
    .where(and(eq(t.jobs.status, "active"), eq(t.jobs.remoteType, "remote")))
    .groupBy(t.jobs.category)
    .orderBy(sql`2 desc`);
  return rows;
});

export const siteStats = shared("site-stats", async () => {
  const [r] = await db.execute<{ jobs: number; remote: number; today: number; companies: number; hiring: number; countries: number }>(sql`
    select
      (select count(*)::int from jobs where status = 'active') as jobs,
      (select count(*)::int from jobs where status = 'active' and remote_type = 'remote') as remote,
      (select count(*)::int from jobs where status = 'active' and remote_type = 'remote' and coalesce(posted_at, first_seen_at) >= now() - interval '24 hours') as today,
      (select count(*)::int from companies where status = 'active') as companies,
      (select count(*)::int from companies where remote_jobs > 0) as hiring,
      (select count(distinct country_code)::int from companies where country_code is not null) as countries
  `);
  return r;
});

export function jobPath(j: { publicId: string; slug: string }) {
  return `/job/${j.slug}-${j.publicId}`;
}

export function parseJobParam(param: string) {
  const m = param.match(/-([0-9a-f]{12})$/) ?? param.match(/^([0-9a-f]{12})$/);
  return m?.[1] ?? null;
}

const latestSweep = shared("last-sweep", async () => {
  const [run] = await db
    .select({ finishedAt: t.ingestionRuns.finishedAt, inserted: t.ingestionRuns.inserted, expired: t.ingestionRuns.expired })
    .from(t.ingestionRuns)
    .where(and(eq(t.ingestionRuns.kind, "jobs"), isNotNull(t.ingestionRuns.finishedAt)))
    .orderBy(desc(t.ingestionRuns.startedAt))
    .limit(1);
  return run ?? null;
});

/** The most recent finished job-board sweep, for "last sweep 40m ago" lines. */
export async function lastSweep() {
  const run = await latestSweep();
  return run && { ...run, finishedAt: reviveDate(run.finishedAt) };
}

const newestJobs = shared("latest-jobs-profiled", async (limit: number) => {
  // Only companies with a directory profile (YC and curated startups and known tech companies). Companies we
  // know only from their job board are mostly large employers (AECOM, AccorHotel…) and don't belong up front.
  const rows = (await db
    .select(cardColumns)
    .from(t.jobs)
    .innerJoin(t.companies, eq(t.companies.id, t.jobs.companyId))
    .where(and(where({}), ne(t.companies.source, "ats"), isNotNull(t.companies.oneLiner), eq(t.companies.status, "active")))
    .orderBy(sql`coalesce(${t.jobs.postedAt}, ${t.jobs.firstSeenAt}) desc`, desc(t.jobs.id))
    .limit(limit * 8)) as JobCard[];
  // One role per company, so a single employer posting the same role in several places can't fill the feed.
  const seen = new Set<string>();
  return rows.filter((j) => !seen.has(j.company.slug) && seen.add(j.company.slug)).slice(0, limit);
});
/** The newest live roles at startups and known companies, one per company, for the home page feed. */
export const latestJobs = async (limit: number) => (await newestJobs(limit)).map(reviveCard);

/** How many live roles are open to a country, for the home page's "open to you" link. */
export const countOpenTo = shared("count-open-to", async (country: string) => countJobs({ country }));

/** Enabled job boards by type ("career pages read directly"). */
export const boardCounts = shared("board-counts", async () =>
  db
    .select({ type: t.sources.type, n: sql<number>`count(*)::int` })
    .from(t.sources)
    .where(eq(t.sources.enabled, true))
    .groupBy(t.sources.type)
    .orderBy(sql`2 desc`),
);
