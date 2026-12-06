import { searchCompanies } from "@/lib/companies";
import { nf } from "@/lib/format";
import { COUNTRY_BY_SLUG } from "@/lib/geo";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Startups by country on Remora";

export default async function Image({ params }: { params: Promise<{ country: string }> }) {
  const c = COUNTRY_BY_SLUG.get((await params).country);
  if (!c) return ogImage({ eyebrow: "Startups", title: "Explore startups worldwide." });
  const { total } = await searchCompanies({ country: c.code }, 1, 1);
  return ogImage({ eyebrow: "Startups", title: `Startups in ${c.name}`, subtitle: "Team size, stage, industry and open remote roles.", facts: [`${nf(total)} companies`] });
}
