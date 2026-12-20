import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobsListing } from "@/components/jobs-listing";
import { RelatedLinks } from "@/components/related-links";
import { nf } from "@/lib/format";
import { countJobs } from "@/lib/jobs";
import { canonicalHub, comboCount, COMBO_HUBS, landingCounts } from "@/lib/landing";
import { absUrl } from "@/lib/site";
import { breadcrumbLd, JsonLd, pageMeta } from "@/lib/seo";
import { comboHub, FACETS, facetBySlug, HUB_BY_SLUG, MIN_COMBO } from "@/lib/taxonomy";

async function resolve(params: PageProps<"/jobs/[hub]/[facet]">["params"]) {
  const p = await params;
  const hub = HUB_BY_SLUG.get(p.hub);
  const facet = facetBySlug(p.facet);
  if (!hub || !facet || !comboHub(hub)) return null;
  const query = { ...hub.query, [facet.kind]: facet.slug };
  // "Remote React Jobs" + "in Europe"; "Remote React jobs" + "at YC startups".
  return { hub, facet, query, title: `${hub.title} ${facet.phrase}`, h1: `${hub.h1} ${facet.phrase}`, path: `/jobs/${canonicalHub(hub).slug}/${facet.slug}` };
}

export async function generateMetadata({ params }: PageProps<"/jobs/[hub]/[facet]">): Promise<Metadata> {
  const r = await resolve(params);
  if (!r) return {};
  const n = await countJobs(r.query);
  const where = r.facet.kind === "region" ? `open to people based ${r.facet.phrase}` : r.facet.phrase;
  return {
    title: `${r.title} (${nf(n)} open)`,
    description: `${nf(n)} ${r.hub.h1} ${where}, pulled from company career pages and re-checked daily.`,
    ...pageMeta(r.path),
    // Combinations need more jobs than a single hub to be indexed: a near-empty "X jobs at Y" page is thin content.
    robots: n >= MIN_COMBO ? undefined : { index: false, follow: true },
  };
}

export default async function ComboPage({ params, searchParams }: PageProps<"/jobs/[hub]/[facet]">) {
  const r = await resolve(params);
  if (!r) notFound();
  const { hub, facet } = r;
  const counts = await landingCounts();
  const link = (h: typeof hub, f: typeof facet) => ({ href: `/jobs/${h.slug}/${f.slug}`, label: `${h.title.replace(/^Remote /, "").replace(/ Jobs$/, "")} ${f.phrase}`, n: comboCount(counts, h, f.slug) });
  const enough = (l: { n: number }) => l.n >= MIN_COMBO;
  // Same skill or field elsewhere, then other skills and fields in the same place or kind of company.
  const sameHub = FACETS.filter((f) => f.slug !== facet.slug && f.kind === facet.kind).map((f) => link(canonicalHub(hub), f)).filter(enough);
  const sameFacet = COMBO_HUBS.filter((h) => h.slug !== canonicalHub(hub).slug && !!h.query.skill === !!hub.query.skill)
    .map((h) => link(h, facet))
    .filter(enough)
    .sort((a, b) => b.n - a.n)
    .slice(0, 24);
  const facetHub = HUB_BY_SLUG.get(`remote-jobs-${facet.slug}`);
  const intro =
    facet.kind === "region"
      ? `${hub.blurb} Only roles that accept people based ${facet.phrase}: open to the region, a country in it, or worldwide.`
      : `${hub.blurb} Only roles ${facet.phrase}.`;
  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: "Jobs", url: absUrl("/jobs") },
          { name: hub.title, url: absUrl(`/jobs/${canonicalHub(hub).slug}`) },
          { name: r.title, url: absUrl(r.path) },
        ])}
      />
      <JobsListing searchParams={await searchParams} fixed={r.query} basePath={`/jobs/${hub.slug}/${facet.slug}`} heading={r.h1[0].toUpperCase() + r.h1.slice(1)} intro={intro} />
      <RelatedLinks title={`${hub.title.replace(/^Remote /, "")} elsewhere`} links={[{ href: `/jobs/${canonicalHub(hub).slug}`, label: `All ${hub.h1}` }, ...sameHub]} />
      <RelatedLinks title={`More ${facet.phrase}`} links={[...(facetHub ? [{ href: `/jobs/${facetHub.slug}`, label: facetHub.h1[0].toUpperCase() + facetHub.h1.slice(1) }] : []), ...sameFacet]} />
    </>
  );
}
