import type { Metadata } from "next";
import Link from "next/link";
import { StartupsListing } from "@/components/startups-listing";
import { countryCounts } from "@/lib/companies";
import { COUNTRY_BY_CODE } from "@/lib/geo";
import { nf } from "@/lib/format";
import { STARTUP_INDUSTRIES } from "@/lib/taxonomy";

export const metadata: Metadata = {
  title: "Startup database",
  description: "Search thousands of startups by industry, country, size and stage. See who is hiring remotely and explore their teams.",
  alternates: { canonical: "/startups" },
};

export default async function StartupsPage({ searchParams }: PageProps<"/startups">) {
  const countries = (await countryCounts()).slice(0, 16);
  return (
    <>
      <StartupsListing searchParams={await searchParams} basePath="/startups" heading="Startups" intro="A global directory of startups, built from the open Y Combinator company directory and joined with live job board data." />
      <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2">
        <div>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">By country</h2>
          <div className="flex flex-wrap gap-1.5">
            {countries.map((c) => {
              const co = COUNTRY_BY_CODE.get(c.code!);
              return co ? (
                <Link key={c.code} href={`/startups/country/${co.slug}`} className="rounded-full border px-3 py-1 text-xs text-muted-foreground hover:text-foreground">
                  {co.name} <span className="tabular">{nf(c.n)}</span>
                </Link>
              ) : null;
            })}
          </div>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">By industry</h2>
          <div className="flex flex-wrap gap-1.5">
            {STARTUP_INDUSTRIES.map((i) => (
              <Link key={i.slug} href={`/startups/industry/${i.slug}`} className="rounded-full border px-3 py-1 text-xs text-muted-foreground hover:text-foreground">
                {i.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
