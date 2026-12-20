import type { MetadataRoute } from "next";
import { and, asc, desc, eq, gt, isNotNull, or, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { COUNTRIES } from "@/lib/geo";
import { jobPath } from "@/lib/jobs";
import { facetTotal, indexableCombos, landingCounts } from "@/lib/landing";
import { absUrl } from "@/lib/site";
import { JOB_HUBS, MIN_INDEXABLE, STARTUP_INDUSTRIES } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";
const JOBS_PER_MAP = 40_000;
/**
 * Job sitemaps (ids 2–5) list ~200K single job pages and invite a full crawl. On Vercel Hobby that used up the
 * plan's function CPU; on Workers Paid a full crawl costs well under a dollar of CPU, but it can keep Neon awake.
 * So they open one at a time: JOB_SITEMAPS is how many are listed, newest jobs first. Raise it (up to 5) once
 * Workers and Neon usage look fine after a crawl.
 */
const JOB_SITEMAPS = 1;
/** 0 = landing pages, 1 = companies, 2+ = jobs. */
export const SITEMAP_IDS = [0, 1, ...Array.from({ length: JOB_SITEMAPS }, (_, i) => i + 2)];

/** 0 = landing pages, 1 = companies, 2+ = jobs. Only pages with live data are listed. */
export async function generateSitemaps() {
  return SITEMAP_IDS.map((id) => ({ id }));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const id = Number(await props.id);
  if (!SITEMAP_IDS.includes(id)) return [];
  const now = new Date();
  if (id === 0) {
    const statics = ["/", "/jobs", "/startups", "/map", "/resume-checker", "/resume-worth", "/pricing", "/mcp", "/docs", "/about", "/contact", "/corrections", "/privacy", "/terms"].map((p) => ({ url: absUrl(p), lastModified: now, changeFrequency: "daily" as const, priority: p === "/" ? 1 : 0.8 }));
    // Count live jobs per hub/country in one pass each, then keep only indexable pages.
    const [cats, skills, countries, startupCountries] = await Promise.all([
      db.execute<{ k: string; n: number }>(sql`select category k, count(*)::int n from jobs where status='active' and remote_type='remote' group by 1`),
      db.execute<{ k: string; n: number }>(sql`select unnest(skills) k, count(*)::int n from jobs where status='active' and remote_type='remote' group by 1`),
      db.execute<{ k: string; n: number }>(sql`select unnest(countries) k, count(*)::int n from jobs where status='active' and remote_type='remote' group by 1`),
      db.execute<{ k: string; n: number }>(sql`select country_code k, count(*)::int n from companies where status='active' and country_code is not null group by 1`),
    ]);
    const m = (rows: { k: string; n: number }[]) => new Map(rows.map((r) => [r.k, r.n]));
    const catN = m(cats), skillN = m(skills), countryN = m(countries), scN = m(startupCountries);
    const worldwide = (await db.execute<{ n: number }>(sql`select count(*)::int n from jobs where status='active' and remote_scope='worldwide'`))[0]?.n ?? 0;
    const [counts, combos] = await Promise.all([landingCounts(), indexableCombos()]);
    const hubN = (h: (typeof JOB_HUBS)[number]) =>
      h.query.category ? (catN.get(h.query.category) ?? 0)
      : h.query.skill ? (skillN.get(h.query.skill) ?? 0)
      : h.query.region ? facetTotal(counts, h.query.region)
      : h.query.segment ? facetTotal(counts, h.query.segment)
      : h.query.worldwide ? worldwide
      : MIN_INDEXABLE; // free-text and level hubs: always well stocked
    // JOB_HUBS has a few duplicate slugs (remote-design is both a category and an alias): list each URL once.
    const hubs = [...new Set(JOB_HUBS.filter((h) => hubN(h) >= MIN_INDEXABLE).map((h) => h.slug))].map((slug) => ({ url: absUrl(`/jobs/${slug}`), lastModified: now, changeFrequency: "daily" as const, priority: 0.7 }));
    // Landing-page combinations ("remote React jobs in Europe"), only those with enough live jobs.
    const comboPages = combos.map((c) => ({ url: absUrl(`/jobs/${c.hub.slug}/${c.facet.slug}`), lastModified: now, changeFrequency: "daily" as const, priority: 0.6 }));
    const countryPages = COUNTRIES.filter((c) => (countryN.get(c.code) ?? 0) + worldwide >= MIN_INDEXABLE).map((c) => ({ url: absUrl(`/jobs/country/${c.slug}`), lastModified: now, changeFrequency: "daily" as const, priority: 0.7 }));
    const startupCountryPages = COUNTRIES.filter((c) => (scN.get(c.code) ?? 0) >= MIN_INDEXABLE).map((c) => ({ url: absUrl(`/startups/country/${c.slug}`), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 }));
    const industries = STARTUP_INDUSTRIES.map((i) => ({ url: absUrl(`/startups/industry/${i.slug}`), lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 }));
    return [...statics, ...hubs, ...comboPages, ...countryPages, ...startupCountryPages, ...industries];
  }
  if (id === 1) {
    const rows = await db
      .select({ slug: t.companies.slug, updatedAt: t.companies.updatedAt, remote: t.companies.remoteJobs })
      .from(t.companies)
      .where(and(eq(t.companies.status, "active"), or(isNotNull(t.companies.description), gt(t.companies.remoteJobs, 0))))
      .orderBy(asc(t.companies.id))
      .limit(50_000);
    return rows.flatMap((c) => [
      { url: absUrl(`/startups/company/${c.slug}`), lastModified: c.updatedAt, changeFrequency: "weekly" as const, priority: 0.5 },
      ...(c.remote > 0 ? [{ url: absUrl(`/jobs/company/${c.slug}`), lastModified: c.updatedAt, changeFrequency: "daily" as const, priority: 0.5 }] : []),
    ]);
  }
  const rows = await db
    // firstSeenAt, not lastSeenAt: lastSeenAt moves on every ingestion pass, which told crawlers that every job
    // changed every few hours and had them re-crawl (and re-render) all of them.
    .select({ publicId: t.jobs.publicId, slug: t.jobs.slug, updatedAt: t.jobs.firstSeenAt })
    .from(t.jobs)
    .where(eq(t.jobs.status, "active"))
    // Newest first, so the first job sitemap carries the jobs people are most likely to search for.
    .orderBy(desc(t.jobs.id))
    .limit(JOBS_PER_MAP)
    .offset((id - 2) * JOBS_PER_MAP);
  return rows.map((j) => ({ url: absUrl(jobPath(j)), lastModified: j.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 }));
}
