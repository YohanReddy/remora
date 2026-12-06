import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, t } from "@/db";
import { JobsListing } from "@/components/jobs-listing";
import { nf } from "@/lib/format";
import { indexable } from "@/lib/seo";

async function company(slug: string) {
  return db.query.companies.findFirst({ where: eq(t.companies.slug, slug), columns: { id: true, name: true, slug: true, remoteJobs: true, oneLiner: true } });
}

export async function generateMetadata({ params }: PageProps<"/jobs/company/[slug]">): Promise<Metadata> {
  const c = await company((await params).slug);
  if (!c) return {};
  return {
    title: `${c.name} remote jobs (${nf(c.remoteJobs)} open)`,
    description: `All ${nf(c.remoteJobs)} open remote and hybrid roles at ${c.name}, read from their own job board. ${c.oneLiner ?? ""}`.trim(),
    alternates: { canonical: `/jobs/company/${c.slug}` },
    robots: indexable(c.remoteJobs >= 1 ? 5 : 0),
  };
}

export default async function CompanyJobs({ params, searchParams }: PageProps<"/jobs/company/[slug]">) {
  const c = await company((await params).slug);
  if (!c) notFound();
  return (
    <JobsListing
      searchParams={await searchParams}
      fixed={{ company: c.slug, remote: "any" }}
      basePath={`/jobs/company/${c.slug}`}
      heading={`Jobs at ${c.name}`}
      intro={
        <>
          Remote and hybrid roles currently listed on {c.name}&apos;s job board. <Link href={`/startups/company/${c.slug}`} className="underline">View company profile</Link>.
        </>
      }
    />
  );
}
