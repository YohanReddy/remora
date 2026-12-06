import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { StartupsListing } from "@/components/startups-listing";
import { countryCounts } from "@/lib/companies";
import { COUNTRY_BY_CODE } from "@/lib/geo";
import { nf } from "@/lib/format";
import { STARTUP_INDUSTRIES } from "@/lib/taxonomy";

export const metadata: Metadata = {
  title: "Startup database",
  description: "Search thousands of startups by industry, country, size and stage. See who is hiring remotely and explore their teams.",
  ...pageMeta("/startups"),
};

export default async function StartupsPage({ searchParams }: PageProps<"/startups">) {
  const countries = (await countryCounts()).slice(0, 16);
  return (
    <>
      <StartupsListing searchParams={await searchParams} basePath="/startups" heading="Startups" intro="A global directory of startups, built from the open Y Combinator company directory and joined with live job board data." />
      <div className="mx-auto grid max-w-6xl gap-10 border-t px-4 pt-8 md:grid-cols-2">
        <div>
          <h2 className="text-sm font-semibold">By country</h2>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {countries.map((c) => {
              const co = COUNTRY_BY_CODE.get(c.code!);
              return co ? (
                <Link key={c.code} href={`/startups/country/${co.slug}`} className="text-muted-foreground transition-colors hover:text-foreground">
                  <span className="underline decoration-border underline-offset-4">{co.name}</span> <span className="font-mono text-[11px]">{nf(c.n)}</span>
                </Link>
              ) : null;
            })}
          </div>
        </div>
        <div>
          <h2 className="text-sm font-semibold">By industry</h2>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {STARTUP_INDUSTRIES.map((i) => (
              <Link key={i.slug} href={`/startups/industry/${i.slug}`} className="text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-tint">
                {i.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
