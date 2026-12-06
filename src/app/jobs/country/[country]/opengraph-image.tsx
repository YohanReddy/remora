import { nf } from "@/lib/format";
import { COUNTRY_BY_SLUG } from "@/lib/geo";
import { countJobs } from "@/lib/jobs";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remote jobs by country on Remora";

export default async function Image({ params }: { params: Promise<{ country: string }> }) {
  const c = COUNTRY_BY_SLUG.get((await params).country);
  if (!c) return ogImage({ eyebrow: "Remote jobs", title: "Remote jobs, straight from the company." });
  const n = await countJobs({ country: c.code });
  return ogImage({ eyebrow: c.name, title: `Remote jobs you can do from ${c.name}`, subtitle: "Including worldwide roles. Verified against each company's own job board.", live: `${nf(n)} open now` });
}
