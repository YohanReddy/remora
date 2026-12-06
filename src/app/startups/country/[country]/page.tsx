import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StartupsListing } from "@/components/startups-listing";
import { searchCompanies } from "@/lib/companies";
import { COUNTRY_BY_SLUG } from "@/lib/geo";
import { nf } from "@/lib/format";
import { indexable } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/startups/country/[country]">): Promise<Metadata> {
  const c = COUNTRY_BY_SLUG.get((await params).country);
  if (!c) return {};
  const { total } = await searchCompanies({ country: c.code }, 1, 1);
  return {
    title: `Startups in ${c.name} (${nf(total)})`,
    description: `Browse ${nf(total)} startups headquartered in ${c.name}, with team size, stage, industry and open remote roles.`,
    alternates: { canonical: `/startups/country/${c.slug}` },
    robots: indexable(total),
  };
}

export default async function Page({ params, searchParams }: PageProps<"/startups/country/[country]">) {
  const c = COUNTRY_BY_SLUG.get((await params).country);
  if (!c) notFound();
  return <StartupsListing searchParams={await searchParams} fixed={{ country: c.code }} basePath={`/startups/country/${c.slug}`} heading={`Startups in ${c.name}`} />;
}
