import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StartupsListing } from "@/components/startups-listing";
import { searchCompanies } from "@/lib/companies";
import { nf } from "@/lib/format";
import { indexable } from "@/lib/seo";
import { STARTUP_INDUSTRIES } from "@/lib/taxonomy";

const find = (slug: string) => STARTUP_INDUSTRIES.find((i) => i.slug === slug);

export async function generateMetadata({ params }: PageProps<"/startups/industry/[industry]">): Promise<Metadata> {
  const ind = find((await params).industry);
  if (!ind) return {};
  const { total } = await searchCompanies({ industry: ind.slug }, 1, 1);
  return {
    title: `${ind.name} startups (${nf(total)})`,
    description: `Explore ${nf(total)} ${ind.name} startups worldwide. Filter by country, size and stage, and see which are hiring remotely.`,
    alternates: { canonical: `/startups/industry/${ind.slug}` },
    robots: indexable(total),
  };
}

export default async function Page({ params, searchParams }: PageProps<"/startups/industry/[industry]">) {
  const ind = find((await params).industry);
  if (!ind) notFound();
  return <StartupsListing searchParams={await searchParams} fixed={{ industry: ind.slug }} basePath={`/startups/industry/${ind.slug}`} heading={`${ind.name} startups`} />;
}
