import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JobsListing } from "@/components/jobs-listing";
import { nf } from "@/lib/format";
import { COUNTRY_BY_SLUG } from "@/lib/geo";
import { countJobs } from "@/lib/jobs";
import { absUrl } from "@/lib/site";
import { breadcrumbLd, indexable, JsonLd, pageMeta } from "@/lib/seo";
import { CATEGORIES, REGION_BY_SLUG } from "@/lib/taxonomy";

export async function generateMetadata({ params }: PageProps<"/jobs/country/[country]">): Promise<Metadata> {
  const c = COUNTRY_BY_SLUG.get((await params).country);
  if (!c) return {};
  const n = await countJobs({ country: c.code });
  return {
    title: `Remote jobs you can do from ${c.name} (${nf(n)} open)`,
    description: `${nf(n)} remote jobs open to people living in ${c.name}, including worldwide roles. Verified against each company's own job board.`,
    ...pageMeta(`/jobs/country/${c.slug}`),
    robots: indexable(n),
  };
}

export default async function CountryJobs({ params, searchParams }: PageProps<"/jobs/country/[country]">) {
  const c = COUNTRY_BY_SLUG.get((await params).country);
  if (!c) notFound();
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Jobs", url: absUrl("/jobs") }, { name: c.name, url: absUrl(`/jobs/country/${c.slug}`) }])} />
      <JobsListing
        searchParams={await searchParams}
        fixed={{ country: c.code }}
        basePath={`/jobs/country/${c.slug}`}
        heading={`Remote jobs from ${c.name}`}
        intro={
          <>
            Roles that accept applicants based in {c.name}: jobs explicitly open to {c.name}, its region, or worldwide. See also{" "}
            <Link href={`/startups/country/${c.slug}`} className="underline">startups in {c.name}</Link>
            {REGION_BY_SLUG.has(c.region) && (
              <>
                {" "}and <Link href={`/jobs/remote-jobs-${c.region}`} className="underline">remote jobs {REGION_BY_SLUG.get(c.region)!.in}</Link>
              </>
            )}
            .
          </>
        }
      />
      <div className="mx-auto max-w-6xl border-t px-4 pt-8">
        <h2 className="text-sm font-semibold">By category</h2>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {CATEGORIES.slice(0, 12).map((cat) => (
            <Link key={cat.slug} href={`/jobs/country/${c.slug}?category=${cat.slug}`} className="text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-tint">
              {cat.name}
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
