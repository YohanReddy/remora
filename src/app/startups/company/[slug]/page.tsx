import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { ArrowUpRight, Link2, Lock, Mail } from "lucide-react";
import { db, t } from "@/db";
import { ChartPanel, PanelInset } from "@/components/chart-panel";
import { CompanyLogo } from "@/components/company-logo";
import { JobCard } from "@/components/job-card";
import { SaveCompanyButton } from "@/components/save-company-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, ListCard, SectionHeading } from "@/components/surface";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { trackView } from "@/lib/analytics";
import { TrackEvent } from "@/components/track-event";
import { getCompany, logoFor } from "@/lib/companies";
import { formatDate, nf } from "@/lib/format";
import { COUNTRY_BY_CODE, flag } from "@/lib/geo";
import { searchJobs } from "@/lib/jobs";
import { getViewer } from "@/lib/session";
import { absUrl } from "@/lib/site";
import { indexable, JsonLd, pageMeta } from "@/lib/seo";

async function load(slug: string) {
  const { user, ent } = await getViewer();
  const c = await getCompany(slug, ent);
  return c ? { c, user, ent } : null;
}

export async function generateMetadata({ params }: PageProps<"/startups/company/[slug]">): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return { title: "Company not found", robots: { index: false } };
  const { c } = r;
  const desc = `${c.oneLiner ?? `${c.name} company profile`}. ${c.hqCity ? `Based in ${c.hqCity}. ` : ""}${c.remoteJobs ? `${c.remoteJobs} open remote roles.` : ""}`;
  return {
    title: `${c.name} - company profile, founders & remote jobs`,
    description: desc.slice(0, 160),
    ...pageMeta(`/startups/company/${c.slug}`),
    robots: indexable(c.description || c.remoteJobs ? 10 : 0),
  };
}

export default async function CompanyPage({ params }: PageProps<"/startups/company/[slug]">) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const { c, user } = r;
  const [jobs, saved] = await Promise.all([
    searchJobs({ company: c.slug, remote: "any" }, 1, 10),
    user ? db.query.savedCompanies.findFirst({ where: and(eq(t.savedCompanies.userId, user.id), eq(t.savedCompanies.companyId, c.id)) }) : null,
  ]);
  const h = await headers();
  after(() => trackView("company", c.id, user?.id ?? null, h).catch(() => {}));
  const country = c.countryCode ? COUNTRY_BY_CODE.get(c.countryCode) : null;

  const facts = [
    c.hqCity && ["Headquarters", `${flag(c.countryCode)} ${c.hqCity}${c.hqCountry ? `, ${c.hqCountry}` : ""}`],
    c.teamSize && ["Team", `${nf(c.teamSize)} people`],
    c.foundedYear && ["Founded", String(c.foundedYear)],
    c.stage && ["Stage", c.stage],
    c.batch && ["Accelerator", `Y Combinator ${c.batch}`],
  ].filter(Boolean) as [string, string][];
  // Industry and YC tags overlap ("B2B" twice); show each once, ignoring case.
  const tags = [...new Map(([c.industry, c.subindustry, ...c.tags.slice(0, 5)].filter(Boolean) as string[]).map((x) => [x.toLowerCase(), x])).values()];

  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: c.name, url: c.website ?? undefined, logo: logoFor(c) ?? undefined, description: c.oneLiner ?? undefined, foundingDate: c.foundedYear ? String(c.foundedYear) : undefined, address: c.hqCity ? { "@type": "PostalAddress", addressLocality: c.hqCity, addressCountry: c.countryCode ?? undefined } : undefined, sameAs: absUrl(`/startups/company/${c.slug}`) }} />
      <ChartPanel soundings={[c.remoteJobs, ...(c.teamSize ? [c.teamSize] : [])]}>
        <div className="mx-auto max-w-6xl px-6 pt-4 pb-10 sm:px-10 sm:pt-8 sm:pb-14">
          <nav className="flex items-center gap-1.5 font-mono text-[11.5px] tracking-[0.06em] uppercase opacity-90" aria-label="Breadcrumb">
            <Link href="/startups" className="hover:underline">Startups</Link>
            {country && (
              <>
                <span aria-hidden>/</span>
                <Link href={`/startups/country/${country.slug}`} className="hover:underline">{country.name}</Link>
              </>
            )}
          </nav>
          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="hero-copy min-w-0 max-w-3xl">
              <span className="inline-flex rounded-xl bg-card p-1.5 shadow-[0_10px_30px_-12px_rgb(60_20_10/0.5)]">
                <CompanyLogo name={c.name} src={logoFor(c)} size={52} />
              </span>
              <h1 className="mt-5 font-serif text-[3rem] leading-[0.95] tracking-[-0.02em] sm:text-[4.4rem]">{c.name}</h1>
              {c.oneLiner && <p className="mt-4 max-w-2xl text-[15.5px] leading-relaxed font-medium opacity-95">{c.oneLiner}</p>}
              {c.remoteJobs > 0 && (
                <p className="mt-4 flex flex-wrap items-center gap-x-2 font-mono text-[11.5px] opacity-90">
                  <span className="live-dot" aria-hidden />
                  <span>Hiring</span>
                  <span aria-hidden>·</span>
                  <span>{nf(c.remoteJobs)} open remote {c.remoteJobs === 1 ? "role" : "roles"}</span>
                </p>
              )}
            </div>
            <PanelInset className="flex shrink-0 flex-wrap gap-1.5">
              {c.website && (
                <Button asChild variant="ghost">
                  <a href={c.website} target="_blank" rel="noopener nofollow">
                    Website <ArrowUpRight />
                  </a>
                </Button>
              )}
              <SaveCompanyButton companyId={c.id} saved={!!saved} />
            </PanelInset>
          </div>
        </div>
      </ChartPanel>
      <div className="mx-auto max-w-6xl px-4 pb-16">
      <div className="grid gap-10 pt-10 lg:grid-cols-[1fr_300px] lg:gap-14">
        <div className="min-w-0 space-y-12">
          {(c.description || tags.length > 0) && (
            <section>
              <h2 className="text-lg font-semibold tracking-[-0.02em]">About</h2>
              {c.description && <p className="mt-3 max-w-2xl text-[15px] leading-7 whitespace-pre-line text-foreground/90">{c.description}</p>}
              {tags.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {tags.map((tg) => (
                    <Badge key={tg} variant="secondary">{tg}</Badge>
                  ))}
                </div>
              )}
            </section>
          )}
          <section>
            <SectionHeading
              title="Open roles"
              note="Remote and hybrid, read from their own job board"
              action={jobs.total > 10 ? <Link href={`/jobs/company/${c.slug}`} className="font-medium text-muted-foreground hover:text-foreground">All {nf(jobs.total)} →</Link> : undefined}
            />
            {jobs.jobs.length ? (
              <ListCard>{jobs.jobs.map((j) => <JobCard key={j.id} job={j} showSave={false} showCompany={false} />)}</ListCard>
            ) : (
              <EmptyState>
                No remote or hybrid roles listed right now.{c.isHiring ? " The company says it's hiring, so their careers page may have more." : ""}
              </EmptyState>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {facts.length > 0 && (
            <Card>
              <CardContent>
              <dl className="divide-y text-sm">
                {facts.map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="text-right font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle><h2 className="font-semibold">Founders & team</h2></CardTitle>
              {c.gated.founders && <CardAction><Lock className="size-4 text-tint-ink" /></CardAction>}
            </CardHeader>
            <CardContent>
            {c.gated.founders ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {c.founderCount > 0 ? `${c.founderCount} founder${c.founderCount > 1 ? "s" : ""} on file with titles and LinkedIn.` : "Founder names, titles and LinkedIn profiles, where publicly available."}
                </p>
                {Array.from({ length: Math.max(1, Math.min(3, c.founderCount)) }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 blur-[3px] select-none" aria-hidden>
                    <div className="size-8 rounded-full bg-muted" />
                    <div className="space-y-1"><div className="h-3 w-28 rounded bg-muted" /><div className="h-2.5 w-20 rounded bg-muted" /></div>
                  </div>
                ))}
                <Button asChild className="w-full"><Link href="/pricing?from=founders">Unlock founders</Link></Button>
                <TrackEvent name="Paywall View" props={{ wall: "founders" }} />
              </div>
            ) : c.founders.length ? (
              <ul className="space-y-3">
                {c.founders.map((f) => (
                  <li key={f.id} className="text-sm">
                    <div className="font-medium">{f.name}</div>
                    {f.title && <div className="text-xs text-muted-foreground">{f.title}</div>}
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      {f.linkedinUrl && <a href={f.linkedinUrl} target="_blank" rel="noopener nofollow" className="inline-flex items-center gap-1 underline"><Link2 className="size-3" /> LinkedIn</a>}
                      {f.twitterUrl && <a href={f.twitterUrl} target="_blank" rel="noopener nofollow" className="inline-flex items-center gap-1 underline"><Link2 className="size-3" /> X</a>}
                      {f.email ? (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="size-3" /> {f.email}
                          <span className={`rounded px-1 font-mono text-[10px] ${f.emailStatus === "verified" ? "bg-brand/10 text-brand" : "bg-muted text-muted-foreground"}`}>{f.emailStatus ?? "unverified"}</span>
                        </span>
                      ) : f.hasEmail ? (
                        <span className="text-muted-foreground">Email: Premium</span>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No public founder information on file yet.</p>
            )}
            </CardContent>
            <CardFooter className="block text-[11px] text-muted-foreground">
              Only publicly published information, with its source.{" "}
              <Link href={`/corrections?company=${c.slug}`} className="underline underline-offset-2">Request a correction or removal</Link>
            </CardFooter>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle><h2 className="font-semibold">Links</h2></CardTitle>
              {c.gated.profile && <CardAction><Lock className="size-4 text-tint-ink" /></CardAction>}
            </CardHeader>
            <CardContent>
            {c.gated.profile ? (
              <p className="text-sm text-muted-foreground">Careers page, LinkedIn and social links are included with Premium. <Link href="/pricing" className="text-foreground underline underline-offset-4">Unlock</Link></p>
            ) : (
              <ul className="space-y-2 text-sm">
                {c.careersUrl && <li><a className="inline-flex items-center gap-1 underline" href={c.careersUrl} target="_blank" rel="noopener nofollow">Careers page <ArrowUpRight className="size-3" /></a></li>}
                {c.linkedinUrl && <li><a className="inline-flex items-center gap-1 underline" href={c.linkedinUrl} target="_blank" rel="noopener nofollow">LinkedIn <ArrowUpRight className="size-3" /></a></li>}
                {c.twitterUrl && <li><a className="inline-flex items-center gap-1 underline" href={c.twitterUrl} target="_blank" rel="noopener nofollow">X / Twitter <ArrowUpRight className="size-3" /></a></li>}
                {c.sourceRef?.startsWith("http") && <li><a className="inline-flex items-center gap-1 underline" href={c.sourceRef} target="_blank" rel="noopener nofollow">Directory listing <ArrowUpRight className="size-3" /></a></li>}
                {!c.careersUrl && !c.linkedinUrl && !c.twitterUrl && <li className="text-muted-foreground">No verified links on file.</li>}
              </ul>
            )}
            </CardContent>
          </Card>
          <p className="px-1 text-[11px] text-muted-foreground">
            Data sources: {c.source === "yc" ? "Y Combinator public directory" : "company job board"}{c.atsType ? `, ${c.atsType} job board` : ""}. {c.lastVerifiedAt ? `Last verified ${formatDate(c.lastVerifiedAt)}.` : "Not verified against the company's own site yet."}
          </p>
        </aside>
      </div>
    </div>
    </>
  );
}
