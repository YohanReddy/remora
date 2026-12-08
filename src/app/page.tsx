import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { and, desc, eq, gt, isNotNull, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { CompanyLogo } from "@/components/company-logo";
import { HeroBackdrop } from "@/components/hero-backdrop";
import { HeroSearch } from "@/components/hero-search";
import { logoFor } from "@/lib/companies";
import { formatSalary, nf, remoteLabel, timeAgo } from "@/lib/format";
import { flag } from "@/lib/geo";
import { organizationLd } from "@/lib/agent-content";
import { JsonLd, pageMeta } from "@/lib/seo";
import { absUrl, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import { countJobs, jobFacets, jobPath, lastSweep, searchJobs, siteStats } from "@/lib/jobs";
import { CATEGORY_BY_SLUG } from "@/lib/taxonomy";
import { visitorGeo } from "@/lib/visitor";

export const dynamic = "force-dynamic";

export const metadata: Metadata = pageMeta("/");

const SITE_LD = {
  "@context": "https://schema.org",
  "@graph": [
    organizationLd(),
    {
      "@type": "WebSite",
      "@id": absUrl("/#website"),
      name: SITE_NAME,
      url: absUrl("/"),
      description: SITE_DESCRIPTION,
      publisher: { "@id": absUrl("/#org") },
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${absUrl("/jobs")}?q={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
  ],
};

const POPULAR = [
  { label: "Next.js", href: "/jobs/remote-nextjs" },
  { label: "AI engineer", href: "/jobs/remote-ai-engineer" },
  { label: "Design", href: "/jobs/remote-design" },
  { label: "Worldwide", href: "/jobs?worldwide=1" },
  { label: "Rust", href: "/jobs/remote-rust" },
  { label: "$150k+", href: "/jobs?minSalary=150000" },
];

const ATS_NAMES: Record<string, string> = { greenhouse: "Greenhouse", lever: "Lever", ashby: "Ashby", workable: "Workable", smartrecruiters: "SmartRecruiters", recruitee: "Recruitee", personio: "Personio" };

const FAQ = [
  ["Where do the jobs come from?", "Directly from companies' own job boards (Greenhouse, Lever, Ashby and others). We don't repost from aggregators, and every listing links to the original posting."],
  ["How fresh is the data?", "Each company board is re-read several times a day. When a role disappears from the company's board, it's marked expired and removed from search within hours."],
  ["What does Premium unlock?", "Full job descriptions, direct application links, salary/technology/department filters, full startup profiles, founder names and contacts, more alerts, saved searches and more resume checks."],
  ["Can I cancel anytime?", "Yes. Plans are week, month or quarter. Cancel from your account and you keep access until the end of the period you paid for."],
  ["Is the founder data public?", "We only show information that founders or companies have published publicly, marked with its source and verification status. Anyone can request a correction or removal."],
  ["Do you support payment in INR?", "Yes. Checkout is handled by our merchant of record, which supports cards and local payment methods, with INR pricing for India."],
];

export default async function Home() {
  const { country: here } = await visitorGeo();
  const [stats, feed, facets, leaders, lastRun, boards, openHere] = await Promise.all([
    siteStats(),
    searchJobs({}, 1, 7),
    jobFacets(),
    db
      .select({ id: t.companies.id, slug: t.companies.slug, name: t.companies.name, logoUrl: t.companies.logoUrl, domain: t.companies.domain, oneLiner: t.companies.oneLiner, remoteJobs: t.companies.remoteJobs })
      .from(t.companies)
      .where(and(gt(t.companies.remoteJobs, 0), isNotNull(t.companies.oneLiner), eq(t.companies.status, "active")))
      .orderBy(desc(t.companies.remoteJobs))
      .limit(8),
    lastSweep(),
    db
      .select({ type: t.sources.type, n: sql<number>`count(*)::int` })
      .from(t.sources)
      .where(eq(t.sources.enabled, true))
      .groupBy(t.sources.type)
      .orderBy(sql`2 desc`),
    here ? countJobs({ country: here.code }) : null,
  ]);
  // Popular searches lead with the visitor's own country (from Vercel IP geolocation), India otherwise.
  const popular = [here ? { label: `Open to ${here.name}`, href: `/jobs/country/${here.slug}` } : { label: "From India", href: "/jobs/country/india" }, ...POPULAR];

  const categories = facets.filter((f) => f.category && f.category !== "other").slice(0, 10);
  const maxCat = Math.max(1, ...categories.map((c) => c.n));
  const boardTotal = boards.reduce((a, b) => a + b.n, 0);

  return (
    <div className="mx-auto max-w-6xl px-4">
      <JsonLd data={SITE_LD} />
      {/* Hero: the pitch on the left, the proof (what just came in) on the right. */}
      <section className="relative isolate grid gap-10 pt-12 pb-16 md:pt-20 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
        {/* Soundings on the chart are real counts: roles per field and per company. */}
        <HeroBackdrop soundings={[...categories.map((c) => c.n), ...leaders.map((c) => c.remoteJobs)]} />
        <div className="flex min-w-0 flex-col justify-center">
          <h1 className="font-serif text-[3.3rem] leading-[0.95] font-normal tracking-[-0.015em] md:text-[4.9rem]">Remote jobs, the hour companies post&nbsp;them.</h1>
          <p className="mt-5 max-w-lg text-[17px] leading-relaxed text-muted-foreground">
            Remora reads {boardTotal > 0 && <span className="text-foreground">{nf(boardTotal)} </span>}companies&apos; own career pages around the clock. No recruiters, no reposts, and no
            &ldquo;remote&rdquo; that turns out to mean &ldquo;US only.&rdquo;
          </p>
          <div className="@container mt-8">
            <HeroSearch />
          </div>
          <p className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted-foreground">
            <span>Popular:</span>
            {popular.map((s) => (
              <Link key={s.href} href={s.href} className="text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:text-foreground hover:decoration-tint">
                {s.label}
              </Link>
            ))}
          </p>
        </div>

        <div className="min-w-0 rounded-2xl bg-subtle p-1.5 shadow-[inset_0_0_0_1px_var(--border)]">
          <div className="flex items-center justify-between px-3.5 pt-2.5 pb-3">
            <h2 className="text-sm font-semibold">Newest on company boards</h2>
            <span className="flex shrink-0 items-center gap-2 font-mono text-xs whitespace-nowrap text-muted-foreground">
              <span className="live-dot" aria-hidden />
              {lastRun?.finishedAt && (
                <>
                  <span className="hidden sm:inline">swept {timeAgo(lastRun.finishedAt)}</span>
                  <span className="hidden sm:inline" aria-hidden>
                    ·
                  </span>
                </>
              )}
              <span>
                <span className="print-num tint-ink">+{nf(stats.today)}</span> today
              </span>
            </span>
          </div>
          <ol className="overflow-hidden rounded-[10px] surface">
            {feed.jobs.map((j) => {
              const salary = formatSalary(j);
              return (
                <li key={j.id} className="border-b last:border-b-0">
                  <Link href={jobPath(j)} className="group flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-subtle">
                    <CompanyLogo name={j.company.name} src={logoFor(j.company)} size={28} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium">{j.title}</div>
                      <div className="truncate text-[12.5px] text-muted-foreground">
                        {j.company.name} · {remoteLabel(j)}
                        {salary && <span className="text-foreground/75"> · {salary}</span>}
                      </div>
                    </div>
                    <span className="tabular shrink-0 font-mono text-[11px] text-muted-foreground group-hover:hidden">{timeAgo(j.postedAt ?? j.firstSeenAt)}</span>
                    <ArrowUpRight className="hidden size-4 shrink-0 text-foreground group-hover:block" />
                  </Link>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap items-center justify-between gap-x-4 px-3.5 py-3 text-sm text-muted-foreground">
            <Link href="/jobs" className="group inline-flex items-center gap-1.5 transition-colors hover:text-foreground">
              All <span className="text-foreground">{nf(stats.remote)}</span> remote jobs
              <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
            {here && openHere != null && openHere > 0 && (
              <Link href={`/jobs/country/${here.slug}`} className="group inline-flex items-center gap-1.5 transition-colors hover:text-foreground">
                <span aria-hidden>{flag(here.code)}</span>
                <span>
                  <span className="text-foreground">{nf(openHere)}</span> open to {here.name}
                </span>
                <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Browse: fields as a histogram, companies as a leaderboard. Real numbers, no cards. */}
      <section className="grid gap-12 border-t py-14 md:grid-cols-2 md:gap-16">
        <div className="min-w-0">
          <Heading title="Where the work is" note={`${nf(stats.remote)} remote roles by field`} />
          <ul className="mt-5 space-y-0.5">
            {categories.map((f) => (
              <li key={f.category}>
                <Link href={`/jobs/remote-${f.category}`} className="group relative flex items-center justify-between gap-4 rounded-md px-2 py-2 text-sm transition-colors hover:bg-subtle">
                  <span className="absolute inset-y-1 left-0 print-bar rounded-[5px] transition-colors" style={{ width: `${Math.max(6, (f.n / maxCat) * 100)}%` }} aria-hidden />
                  <span className="relative font-medium">{CATEGORY_BY_SLUG.get(f.category!)?.name}</span>
                  <span className="print-num tabular relative font-mono text-xs text-muted-foreground group-hover:text-foreground">{nf(f.n)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0">
          <Heading title="Hiring the most" note="Startups with the most open remote roles" />
          <ol className="mt-5">
            {leaders.map((c, i) => (
              <li key={c.id}>
                <Link href={`/startups/company/${c.slug}`} className="group -mx-2 flex items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-subtle">
                  <span className="tabular tint-ink w-4 shrink-0 text-right font-mono text-xs opacity-70">{i + 1}</span>
                  <CompanyLogo name={c.name} src={logoFor(c)} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{c.name}</div>
                    <div className="truncate text-[12.5px] text-muted-foreground">{c.oneLiner}</div>
                  </div>
                  <span className="tabular shrink-0 font-mono text-xs text-muted-foreground group-hover:text-foreground"><span className="print-num">{nf(c.remoteJobs)}</span> roles</span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <ArrowLink href="/startups?hiring=1">All {nf(stats.hiring)} startups hiring</ArrowLink>
            <ArrowLink href="/map">See them on the map</ArrowLink>
          </div>
        </div>
      </section>

      {/* How it works, stated as facts with the counts behind them. */}
      <section className="grid gap-10 border-t py-14 md:grid-cols-[1fr_1.6fr] md:gap-16">
        <Heading title="Why it's different" note="What “from the source” actually means" />
        <div className="grid gap-8 sm:grid-cols-2">
          <Fact title="We read the company's own board">
            {boardTotal > 0 ? (
              <>
                {nf(boardTotal)} career pages on{" "}
                {boards.slice(0, 3).map((b, i, arr) => (
                  <span key={b.type}>
                    {ATS_NAMES[b.type] ?? b.type} ({nf(b.n)})
                    {i < arr.length - 2 ? ", " : i === arr.length - 2 ? " and " : ""}
                  </span>
                ))}
                . Every listing links to the original posting.
              </>
            ) : (
              "Greenhouse, Lever, Ashby and more. Every listing links to the original posting."
            )}
          </Fact>
          <Fact title="Dead listings disappear">
            When a role comes down from the company&apos;s board, it comes down here within hours.
            {lastRun && lastRun.expired > 0 && (
              <>
                {" "}
                The last sweep retired {nf(lastRun.expired)}.
              </>
            )}
          </Fact>
          <Fact title="“Remote” means where you can work">Eligibility is parsed into countries and regions, so a search for {here?.name ?? "India"} only shows roles open to people in {here?.name ?? "India"}.</Fact>
          <Fact title="You can reach the people">Startup profiles show team size, stage and live hiring, and Premium adds founder names and contacts.</Fact>
        </div>
      </section>

      {/* Premium, said once and quietly. */}
      <section className="border-t py-14">
        <div className="flex flex-col gap-6 rounded-2xl bg-subtle p-6 shadow-[inset_0_0_0_1px_var(--border)] md:flex-row md:items-center md:justify-between md:p-8">
          <div className="max-w-xl">
            <h2 className="text-xl font-semibold tracking-[-0.02em]">Searching is free, forever.</h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted-foreground">
              When you&apos;re actively applying, Premium gets you the direct apply link, the full description, salary and stack filters, founder contacts and 20 alerts.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-5">
            <div className="text-sm text-muted-foreground">
              <span className="tabular text-2xl font-semibold tracking-[-0.02em] text-foreground">$6</span>/week
              <div className="text-xs">or $19/month</div>
            </div>
            <Link href="/pricing" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-[transform,background-color] duration-150 hover:bg-primary/90 active:scale-[0.96]">
              See plans <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ: answers visible, no accordion to click through. */}
      <section className="grid gap-10 border-t py-14 md:grid-cols-[1fr_1.6fr] md:gap-16">
        <Heading title="Questions" note="The ones people ask before signing up" />
        <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
          {FAQ.map(([q, a]) => (
            <div key={q}>
              <dt className="text-[15px] font-semibold">{q}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{a}</dd>
            </div>
          ))}
        </dl>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }),
          }}
        />
      </section>
    </div>
  );
}

function Heading({ title, note }: { title: string; note?: string }) {
  return (
    <div>
      <h2 className="text-xl font-semibold tracking-[-0.02em]">{title}</h2>
      {note && <p className="print-label mt-1 text-sm text-muted-foreground">{note}</p>}
    </div>
  );
}

function Fact({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</p>
    </div>
  );
}

function ArrowLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-1 font-medium text-foreground/85 transition-colors hover:text-foreground">
      {children} <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
    </Link>
  );
}
