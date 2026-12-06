import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JobsListing } from "@/components/jobs-listing";
import { nf } from "@/lib/format";
import { countJobs } from "@/lib/jobs";
import { absUrl } from "@/lib/site";
import { breadcrumbLd, indexable, JsonLd } from "@/lib/seo";
import { HUB_BY_SLUG, JOB_HUBS } from "@/lib/taxonomy";

export async function generateMetadata({ params }: PageProps<"/jobs/[hub]">): Promise<Metadata> {
  const hub = HUB_BY_SLUG.get((await params).hub);
  if (!hub) return {};
  const n = await countJobs(hub.query);
  return {
    title: `${hub.title} (${nf(n)} open)`,
    description: `${nf(n)} ${hub.h1} from company career pages. ${hub.blurb}`,
    alternates: { canonical: `/jobs/${hub.slug}` },
    robots: indexable(n),
  };
}

export default async function HubPage({ params, searchParams }: PageProps<"/jobs/[hub]">) {
  const hub = HUB_BY_SLUG.get((await params).hub);
  if (!hub) notFound();
  const related = JOB_HUBS.filter((h) => h.slug !== hub.slug && (h.query.category ? !!hub.query.skill : !!hub.query.category)).slice(0, 12);
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Jobs", url: absUrl("/jobs") }, { name: hub.title, url: absUrl(`/jobs/${hub.slug}`) }])} />
      <JobsListing searchParams={await searchParams} fixed={hub.query} basePath={`/jobs/${hub.slug}`} heading={hub.h1[0].toUpperCase() + hub.h1.slice(1)} intro={hub.blurb} />
      <div className="mx-auto max-w-6xl border-t px-4 pt-8">
        <h2 className="text-sm font-semibold">Related searches</h2>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {related.map((h) => (
            <Link key={h.slug} href={`/jobs/${h.slug}`} className="text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground">
              {h.title}
            </Link>
          ))}
        </p>
      </div>
    </>
  );
}
