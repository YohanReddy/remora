import Link from "next/link";
import { ArrowRight, Check, Globe2, MapPinned, RefreshCw, ShieldCheck, Users } from "lucide-react";
import { and, desc, eq, gt, isNotNull } from "drizzle-orm";
import { db, t } from "@/db";
import { CompanyLogo } from "@/components/company-logo";
import { HeroSearch } from "@/components/hero-search";
import { JobCard } from "@/components/job-card";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { logoFor } from "@/lib/companies";
import { nf } from "@/lib/format";
import { jobFacets, searchJobs, siteStats } from "@/lib/jobs";
import { CATEGORY_BY_SLUG } from "@/lib/taxonomy";

export const dynamic = "force-dynamic";

const SUGGESTIONS = [
  { label: "Next.js", href: "/jobs/remote-nextjs" },
  { label: "AI engineer", href: "/jobs/remote-ai-engineer" },
  { label: "Product design", href: "/jobs/remote-design" },
  { label: "Worldwide", href: "/jobs?worldwide=1" },
  { label: "From India", href: "/jobs/country/india" },
  { label: "Rust", href: "/jobs/remote-rust" },
  { label: "$150k+", href: "/jobs?minSalary=150000" },
];

const FAQ = [
  ["Where do the jobs come from?", "Directly from companies' own job boards (Greenhouse, Lever, Ashby and others). We don't repost from aggregators, and every listing links to the original posting."],
  ["How fresh is the data?", "Each company board is re-read several times a day. When a role disappears from the company's board, it's marked expired and removed from search within hours."],
  ["What does Premium unlock?", "Full job descriptions, direct application links, salary/technology/department filters, full startup profiles, founder names and contacts, more alerts, saved searches and more resume checks."],
  ["Can I cancel anytime?", "Yes. Plans are week, month or quarter. Cancel from your account and you keep access until the end of the period you paid for."],
  ["Is the founder data public?", "We only show information that founders or companies have published publicly, marked with its source and verification status. Anyone can request a correction or removal."],
  ["Do you support payment in INR?", "Yes. Checkout is handled by our merchant of record, which supports cards and local payment methods, with INR pricing for India."],
];

export default async function Home() {
  const [stats, recent, facets, featured] = await Promise.all([
    siteStats(),
    searchJobs({}, 1, 8),
    jobFacets(),
    db
      .select({ id: t.companies.id, slug: t.companies.slug, name: t.companies.name, logoUrl: t.companies.logoUrl, domain: t.companies.domain, oneLiner: t.companies.oneLiner, remoteJobs: t.companies.remoteJobs, hqCity: t.companies.hqCity })
      .from(t.companies)
      .where(and(gt(t.companies.remoteJobs, 0), isNotNull(t.companies.oneLiner), eq(t.companies.status, "active")))
      .orderBy(desc(t.companies.remoteJobs))
      .limit(8),
  ]);

  return (
    <div>
      {/* Hero */}
      <section className="border-b">
        <div className="mx-auto max-w-6xl px-4 pt-16 pb-12 md:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border bg-subtle px-3 py-1 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-brand" /> {nf(stats.today)} new remote roles in the last 24 hours
            </div>
            <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">Discover remote jobs. Explore startups. Find opportunities anywhere.</h1>
            <p className="mx-auto mt-4 max-w-xl text-[15px] text-muted-foreground text-pretty">
              {nf(stats.remote)} remote jobs read straight from company career pages, and {nf(stats.companies)} startups across {stats.countries} countries — searchable in one place.
            </p>
            <div className="mx-auto mt-8 max-w-2xl">
              <HeroSearch />
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {SUGGESTIONS.map((s) => (
                <Link key={s.href} href={s.href} className="rounded-full border px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground">
                  {s.label}
                </Link>
              ))}
            </div>
          </div>
          <dl className="mx-auto mt-12 grid max-w-3xl grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border md:grid-cols-4">
            {[
              ["Open roles", nf(stats.jobs)],
              ["Fully remote", nf(stats.remote)],
              ["Startups", nf(stats.companies)],
              ["Hiring remotely", nf(stats.hiring)],
            ].map(([k, v]) => (
              <div key={k} className="bg-card px-4 py-3 text-center">
                <dd className="tabular text-xl font-semibold">{v}</dd>
                <dt className="text-xs text-muted-foreground">{k}</dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-4 py-14">
        {/* Recent jobs */}
        <section>
          <SectionHead title="Recently added remote jobs" href="/jobs" cta="All jobs" />
          <div className="grid gap-2 md:grid-cols-2">
            {recent.jobs.map((j) => (
              <JobCard key={j.id} job={j} showSave={false} />
            ))}
          </div>
        </section>

        {/* Categories */}
        <section>
          <SectionHead title="Popular categories" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {facets
              .filter((f) => f.category && f.category !== "other")
              .slice(0, 12)
              .map((f) => (
                <Link key={f.category} href={`/jobs/remote-${f.category}`} className="flex items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors hover:border-foreground/20 hover:bg-subtle">
                  <span className="font-medium">{CATEGORY_BY_SLUG.get(f.category!)?.name}</span>
                  <span className="tabular text-xs text-muted-foreground">{nf(f.n)}</span>
                </Link>
              ))}
          </div>
        </section>

        {/* Featured startups */}
        <section>
          <SectionHead title="Startups hiring remotely" href="/startups?hiring=1" cta="Browse startups" />
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((c) => (
              <Link key={c.id} href={`/startups/company/${c.slug}`} className="rounded-xl border p-4 transition-colors hover:border-foreground/20 hover:bg-subtle">
                <div className="flex items-center gap-3">
                  <CompanyLogo name={c.name} src={logoFor(c)} size={36} />
                  <div className="min-w-0">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="text-xs text-brand">{nf(c.remoteJobs)} remote roles</div>
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{c.oneLiner}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* Map CTA */}
        <section className="overflow-hidden rounded-2xl border">
          <div className="grid md:grid-cols-2">
            <div className="flex flex-col justify-center gap-4 p-8 md:p-10">
              <MapPinned className="size-6" />
              <h2 className="text-2xl font-semibold tracking-tight">Explore the startup map</h2>
              <p className="text-sm text-muted-foreground">
                {nf(stats.companies)} startups placed on a live map. Zoom into any city, filter by industry, size or stage, and see who is hiring right now.
              </p>
              <div>
                <Button asChild>
                  <Link href="/map">
                    Open the map <ArrowRight />
                  </Link>
                </Button>
              </div>
            </div>
            <Link href="/map" aria-label="Open startup map" className="relative min-h-64 bg-[radial-gradient(circle_at_30%_40%,oklch(0.55_0.15_165/0.25)_0,transparent_6%),radial-gradient(circle_at_62%_35%,oklch(0.55_0.15_165/0.3)_0,transparent_8%),radial-gradient(circle_at_72%_58%,oklch(0.55_0.15_165/0.2)_0,transparent_5%),radial-gradient(circle_at_48%_62%,oklch(0.55_0.15_165/0.2)_0,transparent_4%)] bg-subtle">
              <div className="absolute inset-0 [background-image:radial-gradient(oklch(0.8_0_0)_1px,transparent_1px)] [background-size:14px_14px] opacity-60" />
            </Link>
          </div>
        </section>

        {/* Why */}
        <section>
          <SectionHead title="Why Remora" />
          <div className="grid gap-4 md:grid-cols-4">
            {[
              [RefreshCw, "Straight from the source", "Read from each company's own job board several times a day. No reposts, no recruiters."],
              [ShieldCheck, "No ghost listings", "Roles that disappear from the source are expired automatically. Every job shows when it was last verified."],
              [Globe2, "Know where you can work", "Remote eligibility is parsed into countries and regions, so “remote from India” actually means it."],
              [Users, "Reach the builders", "Startup profiles with team size, stage, careers pages and live hiring data, so you can go beyond the apply button."],
            ].map(([Icon, title, body]) => {
              const I = Icon as typeof RefreshCw;
              return (
                <div key={title as string} className="rounded-xl border p-5">
                  <I className="size-5" />
                  <h3 className="mt-3 font-medium">{title as string}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{body as string}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Premium */}
        <section className="rounded-2xl border bg-foreground p-8 text-background md:p-10">
          <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Go Premium. Apply first.</h2>
              <p className="mt-2 text-sm opacity-70">Search is free forever. Premium is for when you&apos;re actively applying.</p>
              <ul className="mt-5 grid gap-2 text-sm sm:grid-cols-2">
                {["Direct application links", "Full job descriptions", "Salary & tech filters", "Founder names & contacts", "20 job alerts", "50 resume checks / month"].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <Check className="size-4 text-brand" /> {f}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-background/10 p-6">
              <div className="text-sm opacity-70">From</div>
              <div className="text-4xl font-semibold">
                $6<span className="text-base font-normal opacity-70">/week</span>
              </div>
              <div className="mt-1 text-sm opacity-70">or $19/month · cancel anytime</div>
              <Button asChild variant="secondary" className="mt-5 w-full">
                <Link href="/pricing">See plans</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto max-w-3xl">
          <SectionHead title="Frequently asked questions" />
          <Accordion type="single" collapsible className="rounded-xl border px-4">
            {FAQ.map(([q, a]) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger className="text-[15px]">{q}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }),
            }}
          />
        </section>
      </div>
    </div>
  );
}

function SectionHead({ title, href, cta }: { title: string; href?: string; cta?: string }) {
  return (
    <div className="mb-4 flex items-end justify-between">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          {cta} <ArrowRight className="size-3.5" />
        </Link>
      )}
    </div>
  );
}
