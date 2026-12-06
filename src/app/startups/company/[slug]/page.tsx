import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { ArrowUpRight, BadgeCheck, Briefcase, Calendar, Globe, Link2, Lock, Mail, MapPin, Users } from "lucide-react";
import { db, t } from "@/db";
import { CompanyLogo } from "@/components/company-logo";
import { JobCard } from "@/components/job-card";
import { SaveCompanyButton } from "@/components/save-company-button";
import { Button } from "@/components/ui/button";
import { trackView } from "@/lib/analytics";
import { getCompany, logoFor } from "@/lib/companies";
import { nf } from "@/lib/format";
import { COUNTRY_BY_CODE, flag } from "@/lib/geo";
import { searchJobs } from "@/lib/jobs";
import { getViewer } from "@/lib/session";
import { absUrl } from "@/lib/site";
import { indexable, JsonLd } from "@/lib/seo";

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
    title: `${c.name} — company profile, founders & remote jobs`,
    description: desc.slice(0, 160),
    alternates: { canonical: `/startups/company/${c.slug}` },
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
    c.hqCity && { icon: MapPin, label: "Headquarters", value: `${flag(c.countryCode)} ${c.hqCity}${c.hqCountry ? `, ${c.hqCountry}` : ""}` },
    c.teamSize && { icon: Users, label: "Team size", value: `${nf(c.teamSize)} people` },
    c.foundedYear && { icon: Calendar, label: "Founded", value: String(c.foundedYear) },
    c.stage && { icon: Briefcase, label: "Stage", value: c.stage },
    c.batch && { icon: BadgeCheck, label: "Accelerator", value: `Y Combinator ${c.batch}` },
    { icon: Briefcase, label: "Open remote roles", value: nf(c.remoteJobs) },
  ].filter(Boolean) as { icon: typeof MapPin; label: string; value: string }[];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <JsonLd data={{ "@context": "https://schema.org", "@type": "Organization", name: c.name, url: c.website ?? undefined, logo: logoFor(c) ?? undefined, description: c.oneLiner ?? undefined, foundingDate: c.foundedYear ? String(c.foundedYear) : undefined, address: c.hqCity ? { "@type": "PostalAddress", addressLocality: c.hqCity, addressCountry: c.countryCode ?? undefined } : undefined, sameAs: absUrl(`/startups/company/${c.slug}`) }} />
      <nav className="mb-4 text-sm text-muted-foreground">
        <Link href="/startups" className="hover:text-foreground">Startups</Link>
        {country && (
          <>
            {" / "}
            <Link href={`/startups/country/${country.slug}`} className="hover:text-foreground">{country.name}</Link>
          </>
        )}
      </nav>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <CompanyLogo name={c.name} src={logoFor(c)} size={64} />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-semibold tracking-tight">{c.name}</h1>
          {c.oneLiner && <p className="mt-1 text-[15px] text-muted-foreground">{c.oneLiner}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            {[c.industry, c.subindustry, ...c.tags.slice(0, 5)].filter(Boolean).map((tg) => (
              <span key={tg} className="rounded-md border px-2 py-0.5 text-xs text-muted-foreground">{tg}</span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.website && (
            <Button asChild variant="outline" size="sm">
              <a href={c.website} target="_blank" rel="noopener nofollow">
                <Globe /> Website
              </a>
            </Button>
          )}
          <SaveCompanyButton companyId={c.id} saved={!!saved} />
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-8">
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
            {facts.map((f) => (
              <div key={f.label} className="bg-card px-4 py-3">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground"><f.icon className="size-3.5" /> {f.label}</dt>
                <dd className="mt-0.5 text-sm font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>
          {c.description && (
            <section>
              <h2 className="mb-2 text-sm font-medium text-muted-foreground">About</h2>
              <p className="text-[14.5px] leading-7 whitespace-pre-line">{c.description}</p>
            </section>
          )}
          <section>
            <div className="mb-3 flex items-end justify-between">
              <h2 className="text-lg font-semibold">Open roles</h2>
              {jobs.total > 10 && <Link href={`/jobs/company/${c.slug}`} className="text-sm text-muted-foreground hover:text-foreground">All {nf(jobs.total)} roles →</Link>}
            </div>
            {jobs.jobs.length ? (
              <div className="space-y-2">{jobs.jobs.map((j) => <JobCard key={j.id} job={j} showSave={false} />)}</div>
            ) : (
              <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
                No remote or hybrid roles listed right now.{c.isHiring ? " The company reports it is hiring; check their careers page." : ""}
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-medium">Founders & team</h2>
              {c.gated.founders && <Lock className="size-4 text-muted-foreground" />}
            </div>
            {c.gated.founders ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {c.founderCount > 0 ? `${c.founderCount} founder${c.founderCount > 1 ? "s" : ""} on file with LinkedIn and contact details.` : "Founder names, LinkedIn profiles and verified contact details, where publicly available."}
                </p>
                {Array.from({ length: Math.max(1, Math.min(3, c.founderCount)) }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 blur-[3px] select-none" aria-hidden>
                    <div className="size-8 rounded-full bg-muted" />
                    <div className="space-y-1"><div className="h-3 w-28 rounded bg-muted" /><div className="h-2.5 w-20 rounded bg-muted" /></div>
                  </div>
                ))}
                <Button asChild size="sm" className="w-full"><Link href="/pricing?from=founders">Unlock founders</Link></Button>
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
                          <span className={`rounded px-1 text-[10px] ${f.emailStatus === "verified" ? "bg-brand/10 text-brand" : "bg-muted text-muted-foreground"}`}>{f.emailStatus ?? "unverified"}</span>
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
            <p className="mt-4 text-[11px] text-muted-foreground">
              Only publicly published information, labelled by verification status.{" "}
              <Link href={`/corrections?company=${c.slug}`} className="underline">Request a correction or removal</Link>
            </p>
          </div>

          <div className="rounded-xl border p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-medium">Links</h2>
              {c.gated.profile && <Lock className="size-4 text-muted-foreground" />}
            </div>
            {c.gated.profile ? (
              <p className="text-sm text-muted-foreground">Careers page, LinkedIn and social links are included with Premium. <Link href="/pricing" className="text-brand underline">Unlock</Link></p>
            ) : (
              <ul className="space-y-2 text-sm">
                {c.careersUrl && <li><a className="inline-flex items-center gap-1 underline" href={c.careersUrl} target="_blank" rel="noopener nofollow">Careers page <ArrowUpRight className="size-3" /></a></li>}
                {c.linkedinUrl && <li><a className="inline-flex items-center gap-1 underline" href={c.linkedinUrl} target="_blank" rel="noopener nofollow">LinkedIn <ArrowUpRight className="size-3" /></a></li>}
                {c.twitterUrl && <li><a className="inline-flex items-center gap-1 underline" href={c.twitterUrl} target="_blank" rel="noopener nofollow">X / Twitter <ArrowUpRight className="size-3" /></a></li>}
                {c.sourceRef?.startsWith("http") && <li><a className="inline-flex items-center gap-1 underline" href={c.sourceRef} target="_blank" rel="noopener nofollow">Directory listing <ArrowUpRight className="size-3" /></a></li>}
                {!c.careersUrl && !c.linkedinUrl && !c.twitterUrl && <li className="text-muted-foreground">No verified links on file.</li>}
              </ul>
            )}
          </div>
          <p className="px-1 text-[11px] text-muted-foreground">
            Data sources: {c.source === "yc" ? "Y Combinator public directory" : "company job board"}{c.atsType ? `, ${c.atsType} job board` : ""}. Last verified {c.lastVerifiedAt ? new Date(c.lastVerifiedAt).toLocaleDateString() : "—"}.
          </p>
        </aside>
      </div>
    </div>
  );
}
