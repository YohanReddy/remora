import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { shared } from "@/lib/shared-cache";
import { ProsePage } from "@/components/prose-page";
import { nf, timeAgo } from "@/lib/format";
import { LiveMeta } from "@/components/surface";
import { LEGAL_NAME, OPERATOR, SITE_NAME } from "@/lib/site";
import { SOURCE_NAMES } from "@/lib/source-types";

export const metadata: Metadata = {
  title: "About & data sources",
  description: "How Remora collects remote jobs and startup data: directly from public company job boards, refreshed several times a day, with expired roles removed automatically.",
  ...pageMeta("/about"),
};
export const dynamic = "force-dynamic";

/** The live counts in the intro: the same for everyone, so shared across requests (lib/shared-cache.ts). */
const aboutStats = shared("about-stats", async () => {
  const [s] = await db.execute<{ sources: number; healthy: number; jobs: number; companies: number; last: string | null }>(sql`
    select (select count(*)::int from sources where enabled) sources,
           (select count(*)::int from sources where enabled and consecutive_failures = 0 and last_success_at > now() - interval '1 day') healthy,
           (select count(*)::int from jobs where status = 'active') jobs,
           (select count(*)::int from companies) companies,
           (select max(finished_at)::text from ingestion_runs where status = 'success') last`);
  return s;
});

export default async function About() {
  const s = await aboutStats();
  return (
    <ProsePage
      title={`About ${SITE_NAME}`}
      intro="Remote jobs and startups, read directly from the companies themselves."
      meta={<LiveMeta items={["Live", `${nf(s.healthy)} of ${nf(s.sources)} boards healthy`, s.last && `last refresh ${timeAgo(s.last)}`]} />}
    >
      <p>
        {SITE_NAME} tracks <b>{nf(s.jobs)}</b> open roles from <b>{nf(s.sources)}</b> company job boards ({nf(s.healthy)} refreshed successfully in the last 24 hours) and profiles <b>{nf(s.companies)}</b> startups.
        {s.last && <> The last successful refresh finished {new Date(s.last).toUTCString()}.</>}
      </p>
      <p>{SITE_NAME} is built and run by <a href={OPERATOR.href} target="_blank" rel="noopener me">{OPERATOR.name}</a> at {LEGAL_NAME}.</p>
      <h2>Where jobs come from</h2>
      <p>Every job is read from the public job-board feed a company publishes for exactly this purpose - currently {SOURCE_NAMES} boards. We don&apos;t repost from other job sites, accept paid placements, or write listings ourselves. Each listing links to the company&apos;s original posting.</p>
      <ul>
        <li><b>Freshness.</b> Boards are re-read on a rolling schedule, several times a day. Each job shows when it was last verified on the source.</li>
        <li><b>Expiry.</b> When a role disappears from the company&apos;s board it is marked expired and removed from search. Jobs not seen for 7 days are expired even if a board can&apos;t be reached.</li>
        <li><b>Safety.</b> If a board suddenly returns nothing or far fewer roles than usual, we treat it as a possible outage and keep the last good data instead of wiping it.</li>
        <li><b>Duplicates.</b> The same role posted in several places is collapsed into one listing.</li>
        <li><b>Remote only.</b> We keep roles marked remote or hybrid, and parse location text into the countries and regions you can work from. Parsing is automatic and can be wrong - always confirm eligibility in the original posting.</li>
      </ul>
      <h2>Where startup data comes from</h2>
      <p>Company profiles start from the openly licensed Y Combinator company directory dataset, enriched with each company&apos;s public job board and geocoded headquarters (via OpenStreetMap Nominatim). Hiring status is computed from live job data.</p>
      <h2>Founder information</h2>
      <p>We only show founder details that were published publicly by the founder or company, each with a link to its source: names, titles and LinkedIn or X profiles. We don&apos;t collect or guess founder email addresses. Founders can ask for corrections or removal at any time on the <Link href="/corrections">corrections page</Link>, and removed records are not re-added.</p>
      <h2>Salaries and classification</h2>
      <p>Salaries come from the pay ranges companies publish (structured pay-transparency data or the posting text). Annualised USD figures used for filtering are approximate conversions. Seniority, category and skills are inferred from the job text and may be imperfect.</p>
      <h2>Contact</h2>
      <p>Spotted something wrong? Use the <Link href="/corrections">corrections & removal form</Link> - it goes straight to our review queue.</p>
    </ProsePage>
  );
}
