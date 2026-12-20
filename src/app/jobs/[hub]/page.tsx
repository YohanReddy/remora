import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobsListing } from "@/components/jobs-listing";
import { RelatedLinks } from "@/components/related-links";
import { nf } from "@/lib/format";
import { countJobs } from "@/lib/jobs";
import { canonicalHub, comboCount, COMBO_HUBS, landingCounts } from "@/lib/landing";
import { absUrl } from "@/lib/site";
import { breadcrumbLd, indexable, JsonLd, pageMeta } from "@/lib/seo";
import { comboHub, FACETS, HUB_BY_SLUG, JOB_HUBS, MIN_COMBO, type Hub } from "@/lib/taxonomy";

export async function generateMetadata({ params }: PageProps<"/jobs/[hub]">): Promise<Metadata> {
  const hub = HUB_BY_SLUG.get((await params).hub);
  if (!hub) return {};
  const n = await countJobs(hub.query);
  return {
    title: `${hub.title} (${nf(n)} open)`,
    description: `${nf(n)} ${hub.h1} from company career pages. ${hub.blurb}`,
    ...pageMeta(`/jobs/${hub.slug}`),
    robots: indexable(n),
  };
}

/** "Remote React Jobs" → "React". */
const short = (h: Hub) => h.title.replace(/^Remote /, "").replace(/ Jobs$/, "");

/** Links from this hub to its landing-page combinations (or, on a region/company hub, to the combos inside it). */
async function comboLinks(hub: Hub) {
  const counts = await landingCounts();
  if (comboHub(hub)) {
    const h = canonicalHub(hub);
    const of = (kind: string) =>
      FACETS.filter((f) => f.kind === kind)
        .map((f) => ({ href: `/jobs/${h.slug}/${f.slug}`, label: `${short(h)} ${f.phrase}`, n: comboCount(counts, h, f.slug) }))
        .filter((l) => l.n >= MIN_COMBO);
    return [
      { title: "By region", links: of("region") },
      { title: "By kind of company", links: of("segment") },
    ];
  }
  const facet = hub.query.region ?? hub.query.segment;
  if (!facet) return [];
  const of = (skill: boolean) =>
    COMBO_HUBS.filter((h) => !!h.query.skill === skill)
      .map((h) => ({ href: `/jobs/${h.slug}/${facet}`, label: short(h), n: comboCount(counts, h, facet) }))
      .filter((l) => l.n >= MIN_COMBO)
      .sort((a, b) => b.n - a.n)
      .slice(0, 30);
  return [
    { title: "By field", links: of(false) },
    { title: "By skill", links: of(true) },
  ];
}

export default async function HubPage({ params, searchParams }: PageProps<"/jobs/[hub]">) {
  const hub = HUB_BY_SLUG.get((await params).hub);
  if (!hub) notFound();
  // Skill hubs link to fields and back; region, company and level hubs link to their siblings.
  const sibling = (h: Hub) => (hub.query.region || hub.query.worldwide ? !!(h.query.region || h.query.worldwide) : hub.query.segment ? !!h.query.segment : hub.query.level ? !!h.query.level && !h.query.category : h.query.category ? !!hub.query.skill : !!hub.query.category);
  const related = JOB_HUBS.filter((h) => h.slug !== hub.slug && sibling(h)).slice(0, 12);
  const combos = await comboLinks(hub);
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Jobs", url: absUrl("/jobs") }, { name: hub.title, url: absUrl(`/jobs/${hub.slug}`) }])} />
      <JobsListing searchParams={await searchParams} fixed={hub.query} basePath={`/jobs/${hub.slug}`} heading={hub.h1[0].toUpperCase() + hub.h1.slice(1)} intro={hub.blurb} />
      {combos.map((c) => (
        <RelatedLinks key={c.title} title={c.title} links={c.links} />
      ))}
      <RelatedLinks title="Related searches" links={related.map((h) => ({ href: `/jobs/${h.slug}`, label: h.title }))} />
    </>
  );
}
