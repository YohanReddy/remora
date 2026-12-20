import { nf } from "@/lib/format";
import { countJobs } from "@/lib/jobs";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";
import { comboHub, facetBySlug, HUB_BY_SLUG } from "@/lib/taxonomy";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remote jobs on Remora";

export default async function Image({ params }: { params: Promise<{ hub: string; facet: string }> }) {
  const p = await params;
  const hub = HUB_BY_SLUG.get(p.hub);
  const facet = facetBySlug(p.facet);
  if (!hub || !facet || !comboHub(hub)) return ogImage({ eyebrow: "Remote jobs", title: "Remote jobs, straight from the company." });
  const n = await countJobs({ ...hub.query, [facet.kind]: facet.slug });
  return ogImage({ eyebrow: "Remote jobs", title: `${hub.title} ${facet.phrase}`, subtitle: hub.blurb, live: `${nf(n)} open now`, facts: ["From company job boards"] });
}
