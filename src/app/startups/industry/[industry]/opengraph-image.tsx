import { searchCompanies } from "@/lib/companies";
import { nf } from "@/lib/format";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";
import { STARTUP_INDUSTRIES } from "@/lib/taxonomy";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Startups by industry on Remora";

export default async function Image({ params }: { params: Promise<{ industry: string }> }) {
  const { industry } = await params;
  const ind = STARTUP_INDUSTRIES.find((i) => i.slug === industry);
  if (!ind) return ogImage({ eyebrow: "Startups", title: "Explore startups worldwide." });
  const { total } = await searchCompanies({ industry: ind.slug }, 1, 1);
  return ogImage({ eyebrow: "Startups", title: `${ind.name} startups`, subtitle: "Filter by country, size and stage, and see which are hiring remotely.", facts: [`${nf(total)} companies worldwide`] });
}
