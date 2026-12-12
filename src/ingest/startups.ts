import { and, asc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { CITIES, COUNTRY_BY_CODE, parseLocation } from "@/lib/geo";
import { ADAPTERS, type SourceType } from "./adapters";
import { FetchError, getJson, pool } from "./http";
import { cleanCompanyName, slugify } from "./normalize";

/* ─────────────── YC directory (open dataset: github.com/yc-oss/api) ─────────────── */

type YcCompany = {
  id: number;
  name: string;
  slug: string;
  small_logo_thumb_url?: string;
  website?: string;
  all_locations?: string;
  long_description?: string;
  one_liner?: string;
  team_size?: number | null;
  industry?: string;
  subindustry?: string;
  launched_at?: number;
  tags?: string[];
  isHiring?: boolean;
  batch?: string;
  status?: string;
  stage?: string;
  url?: string;
};

export function domainOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const h = new URL(url.startsWith("http") ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, "");
    return h.includes(".") ? h : null;
  } catch {
    return null;
  }
}

/** "San Francisco, CA, USA; Remote" → first concrete location parts. */
export function parseHq(all: string | undefined) {
  const first = (all ?? "").split(";").map((s) => s.trim()).find((s) => s && !/^remote$/i.test(s)) ?? "";
  const parts = first.split(",").map((s) => s.trim()).filter(Boolean);
  const parsed = parseLocation(first);
  const countryCode = parsed.countries[0] ?? null;
  return {
    raw: first || null,
    city: parts[0] ?? null,
    region: parts.length > 2 ? parts[1] : null,
    countryCode,
    country: countryCode ? (COUNTRY_BY_CODE.get(countryCode)?.name ?? parts.at(-1) ?? null) : (parts.at(-1) ?? null),
  };
}

const YC_URL = "https://yc-oss.github.io/api/companies/all.json";

export async function importYc() {
  const [run] = await db.insert(t.ingestionRuns).values({ kind: "startups", notes: "yc-oss" }).returning();
  try {
    const list = await getJson<YcCompany[]>(YC_URL, { timeoutMs: 60000 });
    if (!Array.isArray(list) || list.length < 1000) throw new Error(`YC dataset looks truncated (${list?.length})`);
    let inserted = 0;
    let updated = 0;
    let rejected = 0;
    for (let i = 0; i < list.length; i += 250) {
      const rows = list.slice(i, i + 250).flatMap((c) => {
        const domain = domainOf(c.website);
        if (!c.name || !c.slug) {
          rejected++;
          return [];
        }
        const hq = parseHq(c.all_locations);
        const city = hq.city?.toLowerCase();
        const known = city ? CITIES[city] : undefined;
        const status = c.status === "Acquired" ? "acquired" : c.status === "Inactive" ? "inactive" : "active";
        return [
          {
            slug: slugify(c.slug || c.name),
            name: c.name.trim(),
            domain,
            website: c.website || null,
            logoUrl: c.small_logo_thumb_url && !c.small_logo_thumb_url.includes("missing") ? c.small_logo_thumb_url : null,
            oneLiner: c.one_liner || null,
            description: c.long_description || null,
            industry: c.industry && c.industry !== "Unspecified" ? c.industry : null,
            subindustry: c.subindustry?.split("->").at(-1)?.trim() || null,
            tags: c.tags ?? [],
            hqCity: hq.city,
            hqRegion: hq.region,
            hqCountry: hq.country,
            countryCode: hq.countryCode,
            locationRaw: c.all_locations || null,
            ...(known && known[0] === hq.countryCode ? { lat: known[1], lng: known[2], geoPrecision: "city" } : {}),
            foundedYear: c.launched_at ? new Date(c.launched_at * 1000).getUTCFullYear() : null,
            teamSize: c.team_size ?? null,
            stage: c.status === "Public" ? "Public" : c.status === "Acquired" ? "Acquired" : (c.stage ?? null),
            accelerator: "Y Combinator",
            batch: c.batch ?? null,
            isHiring: !!c.isHiring,
            status,
            source: "yc",
            sourceRef: c.url ?? String(c.id),
          },
        ];
      });
      // Dedupe by slug & domain inside the batch
      const seen = new Set<string>();
      const batch = rows.filter((r) => {
        const k = r.domain ?? `slug:${r.slug}`;
        if (seen.has(k) || seen.has(`s:${r.slug}`)) return false;
        seen.add(k);
        seen.add(`s:${r.slug}`);
        return true;
      });
      for (const r of batch) {
        // Match on domain first (company matching), then slug.
        const existing = r.domain
          ? await db.query.companies.findFirst({ where: eq(t.companies.domain, r.domain), columns: { id: true, source: true } })
          : await db.query.companies.findFirst({ where: eq(t.companies.slug, r.slug), columns: { id: true, source: true } });
        if (existing) {
          const { slug: _s, isHiring: _h, lat: _la, lng: _ln, ...rest } = r as typeof r & { lat?: number; lng?: number };
          void _s; void _h; void _la; void _ln;
          await db.update(t.companies).set({ ...rest, updatedAt: new Date() }).where(eq(t.companies.id, existing.id));
          updated++;
        } else {
          const slugTaken = await db.query.companies.findFirst({ where: eq(t.companies.slug, r.slug), columns: { id: true } });
          await db
            .insert(t.companies)
            .values({ ...r, slug: slugTaken ? `${r.slug}-${r.domain?.split(".")[0] ?? "yc"}` : r.slug })
            .onConflictDoNothing();
          inserted++;
        }
      }
    }
    await db.update(t.ingestionRuns).set({ status: "success", finishedAt: new Date(), fetched: list.length, inserted, updated, rejected }).where(eq(t.ingestionRuns.id, run.id));
    return { fetched: list.length, inserted, updated, rejected };
  } catch (e) {
    await db.update(t.ingestionRuns).set({ status: "failed", finishedAt: new Date(), notes: String((e as Error).message) }).where(eq(t.ingestionRuns.id, run.id));
    throw e;
  }
}

/* ─────────────── ATS discovery ─────────────── */

export function tokenCandidates(name: string, domain: string | null): string[] {
  const base = name.toLowerCase().replace(/\b(inc|llc|ltd|corp|co|hq|labs?|ai|technologies|technology)\b\.?/g, "").trim();
  const c = new Set<string>();
  const alnum = (s: string) => s.replace(/[^a-z0-9]/g, "");
  if (domain) {
    const root = domain.split(".")[0];
    c.add(alnum(root));
    c.add(root.replace(/[^a-z0-9-]/g, ""));
  }
  c.add(alnum(name.toLowerCase()));
  c.add(alnum(base));
  c.add(name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
  return [...c].filter((s) => s.length >= 2 && s.length <= 60).slice(0, 4);
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Probe the public ATS APIs. Returns a confirmed board or null. */
/** `atsCheckedAt` of a company whose last probe was inconclusive. `retryDiscovery()` picks these up. */
export const RETRY_DISCOVERY = new Date(0);

/** Retry companies whose last probe was inconclusive (rate-limited or unreachable). */
export function retryDiscovery({ limit = 10 } = {}) {
  return runDiscovery({ limit, checkedBefore: new Date(RETRY_DISCOVERY.getTime() + 1) });
}

/** Probe order: the systems startups use most first, so most hits cost the fewest requests. */
export const DISCOVERY_ORDER: readonly SourceType[] = ["ashby", "greenhouse", "lever", "workable", "recruitee", "personio", "smartrecruiters"];
/** Added after the first full discovery pass: rechecked on boardless companies by `ingest rediscover`. */
export const NEW_SOURCE_TYPES: readonly SourceType[] = ["workable", "recruitee", "personio", "smartrecruiters"];

export async function discoverBoard(
  company: { name: string; domain: string | null },
  types: readonly SourceType[] = DISCOVERY_ORDER,
): Promise<{ type: SourceType; token: string; count: number } | null> {
  const n = norm(company.name);
  let transient: unknown = null;
  for (const token of tokenCandidates(company.name, company.domain)) {
    for (const type of types) {
      try {
        const board = await ADAPTERS[type].fetchBoard(token, { probe: true });
        if (!board.postings.length) continue;
        // Confirm the board belongs to this company (slugs collide across companies).
        const nameOk = board.companyName ? norm(board.companyName).includes(n) || n.includes(norm(board.companyName)) : false;
        const mention = board.postings.slice(0, 10).some((p) => {
          const text = `${p.descriptionText ?? ""} ${p.descriptionHtml ?? ""}`.toLowerCase();
          return text.includes(company.name.toLowerCase()) || (company.domain ? text.includes(company.domain) : false);
        });
        if (nameOk || mention) return { type, token, count: board.postings.length };
      } catch (e) {
        // 404 and the like mean "no board under this token". Anything retriable (429, 5xx, network) means we don't know.
        if (!(e instanceof FetchError) || e.retriable) transient ??= e;
      }
    }
  }
  // "No board" is only a finding when every probe got a definite answer.
  if (transient) throw transient;
  return null;
}

/**
 * Probe companies for a public job board.
 * By default only companies never checked; pass `checkedBefore` (with `types`) to recheck boardless
 * companies last checked before that time, e.g. after adding a job system.
 */
export async function runDiscovery({ limit = 60, concurrency = 4, types = DISCOVERY_ORDER, checkedBefore }: { limit?: number; concurrency?: number; types?: readonly SourceType[]; checkedBefore?: Date } = {}) {
  const [run] = await db.insert(t.ingestionRuns).values({ kind: "discovery" }).returning();
  const notChecked = checkedBefore
    ? or(isNull(t.companies.atsCheckedAt), lt(t.companies.atsCheckedAt, checkedBefore))
    : isNull(t.companies.atsCheckedAt);
  const todo = await db
    .select({ id: t.companies.id, name: t.companies.name, domain: t.companies.domain })
    .from(t.companies)
    .where(and(notChecked, isNull(t.companies.atsType), eq(t.companies.status, "active")))
    .orderBy(sql`${t.companies.isHiring} desc`, asc(t.companies.id))
    .limit(limit);
  let found = 0;
  let inconclusive = 0;
  await pool(todo, concurrency, async (c) => {
    let hit: Awaited<ReturnType<typeof discoverBoard>>;
    try {
      hit = await discoverBoard(c, types);
    } catch {
      // A probe was rate-limited or failed temporarily, so "no board" isn't known. Mark the company for retry
      // rather than leaving it unchecked: a host that keeps refusing must not stall discovery of new companies.
      inconclusive++;
      await db.update(t.companies).set({ atsCheckedAt: RETRY_DISCOVERY }).where(eq(t.companies.id, c.id));
      return;
    }
    await db.transaction(async (tx) => {
      await tx
        .update(t.companies)
        .set({ atsCheckedAt: new Date(), ...(hit ? { atsType: hit.type, atsToken: hit.token, careersUrl: ADAPTERS[hit.type].boardUrl(hit.token) } : {}) })
        .where(eq(t.companies.id, c.id));
      if (hit) {
        await tx.insert(t.sources).values({ type: hit.type, token: hit.token, companyId: c.id }).onConflictDoNothing();
        found++;
      }
    });
  });
  await db
    .update(t.ingestionRuns)
    .set({ status: "success", finishedAt: new Date(), sourcesTotal: todo.length, inserted: found, notes: inconclusive ? `${inconclusive} inconclusive (rate-limited or unreachable), left for retry` : null })
    .where(eq(t.ingestionRuns.id, run.id));
  return { checked: todo.length - inconclusive, found, inconclusive };
}

/** Add a known board (admin / seed). Creates the company if needed. */
export async function addSource(type: SourceType, token: string, meta: { name?: string; domain?: string | null } = {}) {
  const board = await ADAPTERS[type].fetchBoard(token); // throws if the board doesn't exist
  const domain = meta.domain ?? null;
  const name = meta.name || (board.companyName && cleanCompanyName(board.companyName)) || token.replace(/[-_]/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());
  let company = domain ? await db.query.companies.findFirst({ where: eq(t.companies.domain, domain) }) : undefined;
  company ??= await db.query.companies.findFirst({ where: eq(t.companies.slug, slugify(name)) });
  if (!company) {
    [company] = await db
      .insert(t.companies)
      .values({ slug: slugify(name), name, domain, website: domain ? `https://${domain}` : null, source: "ats", sourceRef: `${type}:${token}` })
      .returning();
  }
  await db
    .update(t.companies)
    .set({ atsType: type, atsToken: token, atsCheckedAt: new Date(), careersUrl: ADAPTERS[type].boardUrl(token) })
    .where(eq(t.companies.id, company.id));
  const [src] = await db.insert(t.sources).values({ type, token, companyId: company.id }).onConflictDoNothing().returning();
  return { company, source: src, postings: board.postings.length };
}

/* ─────────────── Geocoding (Nominatim, cached, ≤1 req/s) ─────────────── */

export async function runGeocode({ limit = 40 } = {}) {
  const todo = await db
    .select({ id: t.companies.id, city: t.companies.hqCity, region: t.companies.hqRegion, cc: t.companies.countryCode })
    .from(t.companies)
    .where(and(isNull(t.companies.lat), sql`${t.companies.countryCode} is not null`))
    .limit(limit * 5);
  let geocoded = 0;
  let lookups = 0;
  for (const c of todo) {
    const q = [c.city, c.region, c.cc].filter(Boolean).join(", ");
    let hit = await db.query.geocache.findFirst({ where: eq(t.geocache.query, q.toLowerCase()) });
    if (!hit && c.city && lookups < limit) {
      lookups++;
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&city=${encodeURIComponent(c.city)}&countrycodes=${c.cc!.toLowerCase()}`;
        const res = await getJson<{ lat: string; lon: string }[]>(url, { retries: 1 });
        const r = res[0];
        [hit] = await db
          .insert(t.geocache)
          .values({ query: q.toLowerCase(), lat: r ? Number(r.lat) : null, lng: r ? Number(r.lon) : null, countryCode: c.cc, city: c.city })
          .onConflictDoNothing()
          .returning();
      } catch {
        /* leave for next run */
      }
      await new Promise((r) => setTimeout(r, 1100));
    }
    const country = COUNTRY_BY_CODE.get(c.cc!);
    const lat = hit?.lat ?? (hit || !c.city ? country?.lat : null);
    const lng = hit?.lng ?? (hit || !c.city ? country?.lng : null);
    if (lat != null && lng != null) {
      await db
        .update(t.companies)
        .set({ lat, lng, geoPrecision: hit?.lat != null ? "city" : "country" })
        .where(eq(t.companies.id, c.id));
      geocoded++;
    }
  }
  return { geocoded, lookups };
}
