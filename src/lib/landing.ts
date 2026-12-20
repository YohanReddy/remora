import { sql } from "drizzle-orm";
import { db } from "@/db";
import { regionWhere, segmentWhere } from "./jobs";
import { shared } from "./shared-cache";
import { comboHub, FACETS, JOB_HUBS, MIN_COMBO, SEGMENT_BY_SLUG, type Facet, type Hub } from "./taxonomy";

/**
 * Programmatic landing pages: /jobs/{hub}/{facet}, a category or skill hub narrowed to a region ("remote React jobs
 * in Europe") or a kind of company ("remote Python jobs at YC startups"). Which combinations get indexed, linked
 * and listed in the sitemap comes from one count matrix, so a page only exists for search engines when it has jobs.
 */

/** The dimension a combo hub filters on, as a count-matrix key: "cat:frontend", "skill:react". */
export const dimKey = (q: Hub["query"]) => (q.category ? `cat:${q.category}` : q.skill ? `skill:${q.skill}` : "");

/**
 * The hub a combination is canonical under. Two hubs can share a dimension (remote-ai-engineer and remote-ai-ml are
 * both category ai-ml); the first in JOB_HUBS owns its combos, so the same jobs aren't indexed under two URLs.
 */
const CANONICAL = new Map<string, Hub>();
for (const h of JOB_HUBS) if (comboHub(h) && !CANONICAL.has(dimKey(h.query))) CANONICAL.set(dimKey(h.query), h);
export const canonicalHub = (h: Hub) => CANONICAL.get(dimKey(h.query)) ?? h;
export const COMBO_HUBS = [...CANONICAL.values()];

const facetWhere = (f: Facet) => (f.kind === "region" ? regionWhere(f.slug) : segmentWhere(SEGMENT_BY_SLUG.get(f.slug)));

/**
 * Live remote jobs per facet and per facet × category / skill. Keys are "{facet}|" for the facet's total and
 * "{facet}|cat:x" or "{facet}|skill:x" for a combination. One pass over the live jobs; cached for an hour.
 */
export async function computeLandingCounts(): Promise<Record<string, number>> {
  const facets = sql.join(
    FACETS.map((f) => sql`(${f.slug}::text, ${facetWhere(f)})`),
    sql`, `,
  );
  const rows = await db.execute<{ f: string; k: string; n: number }>(sql`
    with m as (
      select f.slug, jobs.category, jobs.skills
      from jobs
      join companies on companies.id = jobs.company_id
      cross join lateral (values ${facets}) f(slug, ok)
      where jobs.status = 'active' and jobs.remote_type = 'remote' and f.ok
    )
    select slug f, '' k, count(*)::int n from m group by 1
    union all
    select slug, 'cat:' || category, count(*)::int from m where category is not null group by 1, 2
    union all
    select slug, 'skill:' || s, count(*)::int from m, unnest(m.skills) s group by 1, 2
  `);
  return Object.fromEntries(rows.map((r) => [`${r.f}|${r.k}`, r.n]));
}
export const landingCounts = shared("landing-counts", computeLandingCounts);

export const facetTotal = (counts: Record<string, number>, facet: string) => counts[`${facet}|`] ?? 0;
export const comboCount = (counts: Record<string, number>, hub: Hub, facet: string) => counts[`${facet}|${dimKey(hub.query)}`] ?? 0;

/** Every combination worth a page: a canonical hub × facet with at least MIN_COMBO live jobs. */
export async function indexableCombos(counts?: Record<string, number>) {
  counts ??= await landingCounts();
  return COMBO_HUBS.flatMap((hub) => FACETS.filter((f) => comboCount(counts, hub, f.slug) >= MIN_COMBO).map((f) => ({ hub, facet: f, n: comboCount(counts, hub, f.slug) })));
}
