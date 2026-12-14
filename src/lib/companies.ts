import { and, arrayOverlaps, desc, eq, gt, gte, inArray, isNotNull, isNull, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { db, t } from "@/db";
import type { Entitlements } from "./entitlements";
import { shared } from "./shared-cache";
import { STARTUP_INDUSTRIES, TEAM_SIZES } from "./taxonomy";

export type CompanyQuery = {
  q?: string;
  industry?: string; // slug from STARTUP_INDUSTRIES
  country?: string; // ISO2
  size?: string; // slug from TEAM_SIZES
  stage?: string;
  hiring?: boolean;
  batch?: string;
  /** Also list companies known only from their job board (no directory profile): large employers, mostly. */
  all?: boolean;
  sort?: "recent" | "jobs" | "name";
};

export function parseCompanyQuery(sp: Record<string, string | string[] | undefined>): CompanyQuery {
  const g = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const sort = g("sort");
  return {
    q: g("q")?.slice(0, 100),
    industry: g("industry"),
    country: g("country")?.toUpperCase().slice(0, 2),
    size: g("size"),
    stage: g("stage"),
    hiring: g("hiring") === "1" || undefined,
    batch: g("batch"),
    all: g("all") === "1" || undefined,
    sort: sort === "recent" || sort === "jobs" || sort === "name" ? sort : undefined,
  };
}

export function companyWhere(q: CompanyQuery): SQL {
  const c: SQL[] = [eq(t.companies.status, "active")];
  if (q.q) c.push(sql`(${t.companies.search} @@ websearch_to_tsquery('english', ${q.q}) or ${t.companies.name} ilike ${`${q.q.replace(/[%_]/g, "")}%`})`);
  if (q.industry) {
    const ind = STARTUP_INDUSTRIES.find((i) => i.slug === q.industry);
    if (ind) c.push(or(inArray(t.companies.industry, ind.match), arrayOverlaps(t.companies.tags, ind.match))!);
  }
  if (q.country) c.push(eq(t.companies.countryCode, q.country));
  if (q.size) {
    const s = TEAM_SIZES.find((x) => x.slug === q.size);
    if (s) c.push(and(gte(t.companies.teamSize, s.min), lte(t.companies.teamSize, s.max))!);
  }
  if (q.stage) c.push(eq(t.companies.stage, q.stage));
  if (q.hiring) c.push(gt(t.companies.remoteJobs, 0));
  if (q.batch) c.push(eq(t.companies.batch, q.batch));
  // Companies added only because we read their job board have no profile and are mostly large employers
  // (AECOM, AbbVie…); they swamped the startup directory. A name search still finds them.
  if (!q.all && !q.q) c.push(ne(t.companies.source, "ats"));
  return and(...c)!;
}

const listCols = {
  id: t.companies.id,
  slug: t.companies.slug,
  name: t.companies.name,
  domain: t.companies.domain,
  logoUrl: t.companies.logoUrl,
  oneLiner: t.companies.oneLiner,
  industry: t.companies.industry,
  hqCity: t.companies.hqCity,
  countryCode: t.companies.countryCode,
  teamSize: t.companies.teamSize,
  stage: t.companies.stage,
  batch: t.companies.batch,
  remoteJobs: t.companies.remoteJobs,
  isHiring: t.companies.isHiring,
  createdAt: t.companies.createdAt,
};
export type CompanyCard = { [K in keyof typeof listCols]: (typeof listCols)[K]["_"]["data"] | null } & { id: number; slug: string; name: string; remoteJobs: number };

export async function searchCompanies(q: CompanyQuery, page = 1, pageSize = 30) {
  const w = companyWhere(q);
  const order =
    q.sort === "recent"
      ? [desc(t.companies.createdAt), desc(t.companies.id)]
      : q.sort === "name"
        ? [t.companies.name]
        : [desc(t.companies.remoteJobs), sql`${t.companies.teamSize} desc nulls last`, t.companies.id];
  const [rows, [{ total }]] = await Promise.all([
    db.select(listCols).from(t.companies).where(w).orderBy(...order).limit(pageSize).offset((page - 1) * pageSize),
    db.select({ total: sql<number>`count(*)::int` }).from(t.companies).where(w),
  ]);
  return { companies: rows as CompanyCard[], total, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/**
 * Company profile. Premium-only fields (careers page, LinkedIn, founders' contact details) are
 * removed server-side for free viewers.
 */
export async function getCompany(slug: string, ent: Pick<Entitlements, "features">) {
  const c = await db.query.companies.findFirst({ where: eq(t.companies.slug, slug) });
  if (!c) return null;
  const founders = await db
    .select()
    .from(t.founders)
    .where(and(eq(t.founders.companyId, c.id), isNull(t.founders.removedAt)))
    .orderBy(t.founders.id);
  const full = ent.features.fullCompanyProfiles;
  const { search: _s, ...company } = c;
  void _s;
  return {
    ...company,
    careersUrl: full ? company.careersUrl : null,
    linkedinUrl: full ? company.linkedinUrl : null,
    twitterUrl: full ? company.twitterUrl : null,
    investors: full ? company.investors : [],
    fundingTotalUsd: full ? company.fundingTotalUsd : null,
    founderCount: founders.length,
    founders: ent.features.founders
      ? founders.map((f) => ({
          id: f.id,
          name: f.name,
          title: f.title,
          bio: f.bio,
          linkedinUrl: f.linkedinUrl,
          twitterUrl: f.twitterUrl,
          email: ent.features.founderEmails ? f.email : null,
          emailStatus: f.emailStatus,
          hasEmail: !!f.email,
          source: f.source,
        }))
      : [],
    gated: { profile: !full, founders: !ent.features.founders, emails: !ent.features.founderEmails },
  };
}

export type MapPoint = [id: number, lng: number, lat: number, hiring: 0 | 1, size: number];

/** Compact payload for the map: [id, lng, lat, hiring, teamSize]. Names are fetched on click. */
export async function mapPoints(q: CompanyQuery): Promise<MapPoint[]> {
  const rows = await db
    .select({ id: t.companies.id, lat: t.companies.lat, lng: t.companies.lng, remote: t.companies.remoteJobs, hiring: t.companies.isHiring, size: t.companies.teamSize })
    .from(t.companies)
    .where(and(companyWhere(q), isNotNull(t.companies.lat), isNotNull(t.companies.lng)));
  // Deterministic jitter so co-located startups don't stack perfectly at full zoom.
  return rows.map((r) => {
    const j = ((r.id * 9301 + 49297) % 233280) / 233280 - 0.5;
    const k = ((r.id * 4271 + 13) % 1000) / 1000 - 0.5;
    return [r.id, +(r.lng! + j * 0.04).toFixed(4), +(r.lat! + k * 0.03).toFixed(4), r.remote > 0 || r.hiring ? 1 : 0, r.size ?? 0];
  });
}

export async function companiesByIds(ids: number[]) {
  if (!ids.length) return [];
  return (await db.select(listCols).from(t.companies).where(inArray(t.companies.id, ids))) as CompanyCard[];
}

export const countryCounts = shared("country-counts", async () =>
  db
    .select({ code: t.companies.countryCode, n: sql<number>`count(*)::int`, hiring: sql<number>`count(*) filter (where ${t.companies.remoteJobs} > 0)::int` })
    .from(t.companies)
    .where(and(eq(t.companies.status, "active"), isNotNull(t.companies.countryCode)))
    .groupBy(t.companies.countryCode)
    .orderBy(sql`2 desc`),
);

/** Startups with the most open remote roles and a one-line pitch, for the home page. */
export const topHiringCompanies = shared("top-hiring-companies", async (limit: number) =>
  db
    .select({ id: t.companies.id, slug: t.companies.slug, name: t.companies.name, logoUrl: t.companies.logoUrl, domain: t.companies.domain, oneLiner: t.companies.oneLiner, remoteJobs: t.companies.remoteJobs })
    .from(t.companies)
    .where(and(gt(t.companies.remoteJobs, 0), isNotNull(t.companies.oneLiner), eq(t.companies.status, "active")))
    .orderBy(desc(t.companies.remoteJobs))
    .limit(limit),
);

export function logoFor(c: { logoUrl?: string | null; domain?: string | null }) {
  if (c.logoUrl) return c.logoUrl;
  if (c.domain) return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(c.domain)}&sz=64`;
  return null;
}
