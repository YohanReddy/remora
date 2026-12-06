import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { JobsListing } from "@/components/jobs-listing";

export const metadata: Metadata = {
  title: "Remote jobs",
  description: "Search remote jobs pulled directly from thousands of company career pages. Filter by country, category, level, salary and technology.",
  ...pageMeta("/jobs"),
};

export default async function JobsPage({ searchParams }: PageProps<"/jobs">) {
  const sp = await searchParams;
  return <JobsListing searchParams={sp} basePath="/jobs" heading="Remote jobs" intro="Every listing links to the company's own job board and is re-checked several times a day. Expired roles are removed automatically." />;
}
