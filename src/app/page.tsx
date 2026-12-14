import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { CompanyLogo } from "@/components/company-logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { HalftoneChart } from "@/components/halftone";
import { HeroSearch } from "@/components/hero-search";
import { SignupForm } from "@/components/signup-form";
import { SiteDock } from "@/components/site-dock";
import { logoFor, topHiringCompanies } from "@/lib/companies";
import { formatSalary, nf, remoteLabel, timeAgo } from "@/lib/format";
import { organizationLd } from "@/lib/agent-content";
import { JsonLd, pageMeta } from "@/lib/seo";
import { absUrl, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";
import { boardCounts, countOpenTo, jobFacets, jobPath, lastSweep, latestJobs, siteStats } from "@/lib/jobs";
import { CATEGORY_BY_SLUG } from "@/lib/taxonomy";
import { visitorGeo } from "@/lib/visitor";
import { getSession } from "@/lib/session";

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

export default async function Home() {
  // Signed-in users have their own home: the dashboard. This page is for visitors.
  if ((await getSession())?.user) redirect("/dashboard");
  return <Landing />;
}

async function Landing() {
  const { country: here } = await visitorGeo();
  // All shared across visitors (lib/shared-cache.ts): a CDN miss re-renders without re-running these.
  const [stats, feed, facets, leaders, lastRun, boards, openHere] = await Promise.all([
    siteStats(),
    latestJobs(6),
    jobFacets(),
    topHiringCompanies(10),
    lastSweep(),
    boardCounts(),
    here ? countOpenTo(here.code) : null,
  ]);
  // Popular searches lead with the visitor's own country (their own pick), India otherwise.
  const popular = [here ? { label: openHere ? `${nf(openHere)} open to ${here.name}` : `Open to ${here.name}`, href: `/jobs/country/${here.slug}` } : { label: "From India", href: "/jobs/country/india" }, ...POPULAR];

  const categories = facets.filter((f) => f.category && f.category !== "other").slice(0, 10);
  const maxCat = Math.max(1, ...categories.map((c) => c.n));
  const boardTotal = boards.reduce((a, b) => a + b.n, 0);

  const numbers = [
    { n: nf(stats.remote), label: "remote roles open now" },
    { n: nf(boardTotal || stats.companies), label: "career pages read directly" },
    { n: `+${nf(stats.today)}`, label: "posted in the last 24 hours" },
    lastRun && lastRun.expired > 0 ? { n: nf(lastRun.expired), label: "dead listings pulled last sweep" } : { n: nf(stats.hiring), label: "startups hiring remotely" },
  ];

  return (
    <div>
      <JsonLd data={SITE_LD} />

      {/* Hero: a framed panel with the sea chart printed across it, and the live feed surfacing out of it. */}
      <section className="mx-auto max-w-[1440px] px-2 pt-2 sm:px-3">
        <div className="hero-panel relative isolate overflow-hidden rounded-[22px] sm:rounded-[28px]">
          {/* Soundings on the chart are real counts: roles per field and per company. */}
          <HalftoneChart className="hero-chart absolute inset-0 -z-10 size-full" soundings={[...categories.map((c) => c.n), ...leaders.map((c) => c.remoteJobs)]} />
          <SiteDock />

          <div className="mx-auto flex max-w-3xl flex-col items-center hero-copy px-4 pt-8 text-center sm:pt-12">
            <span className="inline-flex items-center gap-2 hero-pill rounded-full px-3 py-1 font-mono text-[11.5px] backdrop-blur-sm">
              <span className="live-dot" aria-hidden />+{nf(stats.today)} today
              {lastRun?.finishedAt && <span className="opacity-75">· swept {timeAgo(lastRun.finishedAt)}</span>}
            </span>
            <h1 className="mt-6 font-serif text-[3.1rem] leading-[0.95] font-normal tracking-[-0.02em] text-balance sm:text-[4.6rem] md:text-[5.6rem]">Remote jobs, the hour they&apos;re posted.</h1>
            <p className="mt-5 text-[16px] font-medium opacity-95 sm:text-[17px]">Straight from {boardTotal > 0 ? nf(boardTotal) : "thousands of"} company career pages. No reposts.</p>
            <div className="@container mt-8 w-full max-w-2xl text-left text-foreground">
              <HeroSearch />
            </div>
            <p className="mt-4 flex flex-wrap justify-center gap-x-3 gap-y-1.5 text-[13px]">
              {popular.map((s) => (
                <Link key={s.href} href={s.href} className="font-medium opacity-90 underline decoration-current/40 underline-offset-4 transition-opacity hover:opacity-100">
                  {s.label}
                </Link>
              ))}
            </p>
          </div>

          {/* The product, surfacing: the newest postings in an app window cropped by the panel. */}
          <div className="relative mx-auto mt-12 -mb-16 max-w-3xl px-3 sm:mt-16 sm:px-6">
            <div className="overflow-hidden rounded-t-2xl bg-card text-foreground shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_30px_60px_-20px_rgb(60_20_10/0.45)]">
              <div className="flex items-center gap-3 border-b px-4 py-2.5">
                <span className="hidden gap-1.5 sm:flex" aria-hidden>
                  <span className="size-2.5 rounded-full bg-border" />
                  <span className="size-2.5 rounded-full bg-border" />
                  <span className="size-2.5 rounded-full bg-border" />
                </span>
                <h2 className="flex-1 truncate font-mono sm:text-center text-[11.5px] text-muted-foreground">Newest on company boards</h2>
                <Link href="/jobs" className="font-mono text-[11.5px] text-muted-foreground hover:text-foreground">
                  all {nf(stats.remote)} →
                </Link>
              </div>
              <ol>
                {feed.map((j) => {
                  const salary = formatSalary(j);
                  return (
                    <li key={j.id} className="border-b last:border-b-0">
                      <Link href={jobPath(j)} className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-subtle">
                        <CompanyLogo name={j.company.name} src={logoFor(j.company)} size={30} />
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
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4">
        {/* Who's hiring: real companies with the most open remote roles. */}
        <section className="pt-14">
          <p className="print-label text-center text-muted-foreground">Hiring the most right now</p>
          <Card className="mt-6 rounded-2xl py-0">
          <ul className="grid grid-cols-2 sm:grid-cols-5">
            {leaders.map((c) => (
              <li key={c.id} className="-mr-px -mb-px border-r border-b">
                <Link href={`/startups/company/${c.slug}`} className="group flex h-full items-center gap-2.5 px-4 py-4 transition-colors hover:bg-subtle">
                  <CompanyLogo name={c.name} src={logoFor(c)} size={26} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{c.name}</span>
                  <span className="tabular font-mono text-[11px] text-muted-foreground group-hover:text-foreground">{nf(c.remoteJobs)}</span>
                </Link>
              </li>
            ))}
          </ul>
          </Card>
        </section>

        {/* The numbers behind "from the source". */}
        <section className="grid grid-cols-2 gap-y-10 py-20 md:grid-cols-4">
          {numbers.map((x) => (
            <div key={x.label} className="px-2 text-center">
              <div className="tabular font-serif text-[2.8rem] leading-none tracking-[-0.02em] md:text-[3.6rem]">{x.n}</div>
              <div className="mt-3 text-sm text-muted-foreground">{x.label}</div>
            </div>
          ))}
        </section>

        {/* Fields as a dot-screen bar chart. */}
        <section className="border-t py-16">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <h2 className="font-serif text-[2.4rem] leading-[1] tracking-[-0.02em] md:text-[3.2rem]">Where the work is</h2>
            <ArrowLink href="/jobs">Browse all {nf(stats.remote)} roles</ArrowLink>
          </div>
          <div className="-mx-4 mt-10 overflow-x-auto px-4">
            <ul className="flex h-72 min-w-[720px] items-end gap-2 md:gap-3">
              {categories.map((f) => (
                <li key={f.category} className="h-full flex-1">
                  <Link href={`/jobs/remote-${f.category}`} className="group flex h-full flex-col justify-end">
                    <span className="tabular mb-2 text-center font-serif text-xl leading-none">{nf(f.n)}</span>
                    <span className="print-col block rounded-t-md" style={{ height: `${Math.max(4, (f.n / maxCat) * 78)}%` }} aria-hidden />
                    <span className="mt-3 line-clamp-2 h-9 text-center text-[12px] leading-tight text-muted-foreground group-hover:text-foreground">{CATEGORY_BY_SLUG.get(f.category!)?.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* The free account: pick a field from the chart above, get its new roles by email. */}
        <section className="mb-6 grid gap-6 rounded-2xl border p-6 md:grid-cols-[1fr_minmax(0,26rem)] md:items-center md:p-8">
          <div>
            <h2 className="font-serif text-[2.2rem] leading-[1] tracking-[-0.02em] md:text-[2.6rem]">Get the next ones by email.</h2>
            <p className="mt-2 text-[15px] text-muted-foreground">A free account with a job alert. Your first matches within the hour, then new roles every morning.</p>
          </div>
          <SignupForm
            choices={[
              ...categories.map((f) => ({ name: `Remote ${CATEGORY_BY_SLUG.get(f.category!)?.name ?? f.category} jobs`, query: `category=${f.category}` })),
              { name: "All new remote jobs", query: "", frequency: "weekly" as const },
            ]}
          />
        </section>

        {/* Premium, said once and quietly. */}
        <Card className="mb-16 rounded-2xl bg-subtle [--card-spacing:--spacing(6)] md:[--card-spacing:--spacing(8)]">
          <CardContent className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="font-serif text-[1.9rem] leading-none tracking-[-0.02em]">Searching is free, forever.</h2>
            <p className="mt-2 text-[15px] text-muted-foreground">Premium adds direct apply links, salary filters and founder profiles.</p>
          </div>
          <div className="flex shrink-0 items-center gap-5">
            <div className="text-sm text-muted-foreground">
              <span className="tabular text-2xl font-semibold tracking-[-0.02em] text-foreground">$6</span>/week
            </div>
            <Button asChild size="lg" className="h-10 px-4">
              <Link href="/pricing">
                See plans <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
          </div>
          </CardContent>
        </Card>
      </div>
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
