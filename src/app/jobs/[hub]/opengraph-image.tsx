import { nf } from "@/lib/format";
import { countJobs } from "@/lib/jobs";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";
import { HUB_BY_SLUG } from "@/lib/taxonomy";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remote jobs on Remora";

export default async function Image({ params }: { params: Promise<{ hub: string }> }) {
  const hub = HUB_BY_SLUG.get((await params).hub);
  if (!hub) return ogImage({ eyebrow: "Remote jobs", title: "Remote jobs, straight from the company." });
  const n = await countJobs(hub.query);
  return ogImage({ eyebrow: "Remote jobs", title: hub.title, subtitle: hub.blurb, live: `${nf(n)} open now`, facts: ["From company job boards"] });
}
