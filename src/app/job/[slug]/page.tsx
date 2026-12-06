import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { ArrowUpRight, Briefcase, Building2, CalendarDays, CheckCircle2, Clock, Lock, MapPin, Users, Wallet } from "lucide-react";
import { db, t } from "@/db";
import { CompanyLogo } from "@/components/company-logo";
import { JobCard } from "@/components/job-card";
import { SaveJobButton } from "@/components/save-job-button";
import { ShareButtons } from "@/components/share-button";
import { Button } from "@/components/ui/button";
import { trackView } from "@/lib/analytics";
import { logoFor } from "@/lib/companies";
import { categoryName, formatDate, formatSalary, levelName, nf, remoteLabel, skillName, timeAgo, typeName } from "@/lib/format";
import { countryName } from "@/lib/geo";
import { getJob, jobPath, parseJobParam, similarJobs } from "@/lib/jobs";
import { getViewer } from "@/lib/session";
import { absUrl } from "@/lib/site";

async function load(slug: string) {
  const id = parseJobParam(slug);
  if (!id) return null;
  const { user, ent } = await getViewer();
  const job = await getJob(id, ent);
  return job ? { job, user, ent } : null;
}

export async function generateMetadata({ params }: PageProps<"/job/[slug]">): Promise<Metadata> {
  const r = await load((await params).slug);
  if (!r) return { title: "Job not found", robots: { index: false } };
  const { job } = r;
  const title = `${job.title} at ${job.company.name}`;
  const desc = `${remoteLabel(job)}${formatSalary(job) ? ` · ${formatSalary(job)}` : ""}. ${job.descriptionPreview.slice(0, 140)}`;
  return {
    title,
    description: desc,
    alternates: { canonical: jobPath(job) },
    robots: job.status === "active" ? undefined : { index: false, follow: true },
    openGraph: { title, description: desc, url: jobPath(job), type: "article" },
  };
}

const EMPLOYMENT_SCHEMA: Record<string, string> = { full_time: "FULL_TIME", part_time: "PART_TIME", contract: "CONTRACTOR", internship: "INTERN", temporary: "TEMPORARY" };

export default async function JobPage({ params }: PageProps<"/job/[slug]">) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) notFound();
  const { job, user, ent } = r;
  if (slug !== `${job.slug}-${job.publicId}`) permanentRedirect(jobPath(job));

  const [similar, saved] = await Promise.all([
    similarJobs(job),
    user ? db.query.savedJobs.findFirst({ where: and(eq(t.savedJobs.userId, user.id), eq(t.savedJobs.jobId, job.id)) }) : null,
  ]);
  const h = await headers();
  after(() => trackView("job", job.id, user?.id ?? null, h).catch(() => {}));

  const salary = formatSalary(job);
  const active = job.status === "active";
  const posted = job.postedAt ?? job.firstSeenAt;
  const validThrough = new Date(new Date(job.lastSeenAt).getTime() + 30 * 86400_000);

  const jsonLd = active
    ? {
        "@context": "https://schema.org",
        "@type": "JobPosting",
        title: job.title,
        description: job.descriptionPreview,
        datePosted: new Date(posted).toISOString(),
        validThrough: validThrough.toISOString(),
        employmentType: EMPLOYMENT_SCHEMA[job.employmentType ?? ""] ?? "FULL_TIME",
        hiringOrganization: { "@type": "Organization", name: job.company.name, sameAs: job.companyFull.website ?? undefined, logo: logoFor(job.company) ?? undefined },
        ...(job.remoteType === "remote"
          ? {
              jobLocationType: "TELECOMMUTE",
              applicantLocationRequirements: job.remoteScope === "worldwide" || !job.countries.length ? { "@type": "AdministrativeArea", name: "Worldwide" } : job.countries.slice(0, 20).map((c) => ({ "@type": "Country", name: countryName(c) })),
            }
          : { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: job.locationRaw?.split(/[·,]/)[0]?.trim(), addressCountry: job.countries[0] } } }),
        ...(job.salaryMin || job.salaryMax
          ? {
              baseSalary: {
                "@type": "MonetaryAmount",
                currency: job.salaryCurrency,
                value: { "@type": "QuantitativeValue", minValue: job.salaryMin ?? undefined, maxValue: job.salaryMax ?? undefined, unitText: (job.salaryPeriod ?? "year").toUpperCase() },
              },
            }
          : {}),
        directApply: false,
        url: absUrl(jobPath(job)),
      }
    : null;

  const facts = [
    { icon: MapPin, label: "Location", value: remoteLabel(job) },
    salary && { icon: Wallet, label: "Salary", value: salary },
    levelName(job.experienceLevel) && { icon: Briefcase, label: "Level", value: levelName(job.experienceLevel) },
    typeName(job.employmentType) && { icon: Clock, label: "Type", value: typeName(job.employmentType) },
    { icon: CalendarDays, label: "Posted", value: formatDate(posted) },
    { icon: CheckCircle2, label: "Last verified", value: timeAgo(job.lastSeenAt) },
  ].filter(Boolean) as { icon: typeof MapPin; label: string; value: string }[];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <nav className="mb-4 text-sm text-muted-foreground">
        <Link href="/jobs" className="hover:text-foreground">Jobs</Link>
        {job.category && (
          <>
            {" / "}
            <Link href={`/jobs/remote-${job.category}`} className="hover:text-foreground">{categoryName(job.category)}</Link>
          </>
        )}
      </nav>
      {!active && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          This job is no longer listed on {job.company.name}&apos;s job board (removed {timeAgo(job.expiredAt)}). See similar open roles below.
        </div>
      )}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <article className="min-w-0">
          <div className="flex items-start gap-4">
            <CompanyLogo name={job.company.name} src={logoFor(job.company)} size={56} />
            <div className="min-w-0">
              <h1 className="text-2xl font-semibold tracking-tight">{job.title}</h1>
              <Link href={`/startups/company/${job.company.slug}`} className="mt-1 inline-flex items-center gap-1.5 text-[15px] text-muted-foreground hover:text-foreground">
                <Building2 className="size-4" /> {job.company.name}
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {ent.features.applyLinks ? (
              job.applyUrl ? (
                <Button asChild size="lg">
                  <a href={job.applyUrl} target="_blank" rel="noopener nofollow">
                    Apply on {job.company.name} <ArrowUpRight />
                  </a>
                </Button>
              ) : (
                <Button size="lg" disabled>No longer accepting applications</Button>
              )
            ) : (
              <Button asChild size="lg">
                <Link href={`/pricing?from=apply`}>
                  <Lock /> Unlock to apply
                </Link>
              </Button>
            )}
            <SaveJobButton jobId={job.id} saved={!!saved} withLabel />
            <ShareButtons url={absUrl(jobPath(job))} title={`${job.title} at ${job.company.name}`} />
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-3">
            {facts.map((f) => (
              <div key={f.label} className="bg-card px-4 py-3">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <f.icon className="size-3.5" /> {f.label}
                </dt>
                <dd className="mt-0.5 text-sm font-medium">{f.value}</dd>
              </div>
            ))}
          </dl>

          {job.skills.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {job.skills.map((s) => (
                <Link key={s} href={`/jobs/remote-${s}`} className="rounded-md border px-2 py-0.5 text-xs hover:bg-accent">
                  {skillName(s)}
                </Link>
              ))}
            </div>
          )}

          <div className="mt-8">
            <h2 className="mb-2 text-sm font-medium text-muted-foreground">About the role</h2>
            {job.descriptionHtml ? (
              <div className="prose-job" dangerouslySetInnerHTML={{ __html: job.descriptionHtml }} />
            ) : (
              <div className="relative">
                <p className="prose-job whitespace-pre-line">{job.descriptionPreview}</p>
                {job.descriptionTruncated && (
                  <div className="relative mt-2">
                    <div className="pointer-events-none absolute -top-24 h-24 w-full bg-gradient-to-b from-transparent to-background" />
                    <div className="rounded-xl border bg-subtle p-5 text-center">
                      <Lock className="mx-auto mb-2 size-5 text-muted-foreground" />
                      <p className="font-medium">Read the full description and apply</p>
                      <p className="mt-1 text-sm text-muted-foreground">Premium unlocks full descriptions, direct application links, founder contacts and advanced filters.</p>
                      <Button asChild className="mt-4">
                        <Link href="/pricing">See plans from $6/week</Link>
                      </Button>
                      {!user && (
                        <p className="mt-3 text-xs text-muted-foreground">
                          Already a member? <Link href={`/login?next=${encodeURIComponent(jobPath(job))}`} className="underline">Sign in</Link>
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          <p className="mt-8 text-xs text-muted-foreground">
            Source: {job.company.name}&apos;s public {job.source[0].toUpperCase() + job.source.slice(1)} job board · first seen {formatDate(job.firstSeenAt)} · last verified {timeAgo(job.lastSeenAt)}.{" "}
            <Link href={`/corrections?company=${job.company.slug}`} className="underline">Report an issue</Link>
          </p>
        </article>

        <aside className="space-y-4">
          <div className="rounded-xl border p-4">
            <div className="flex items-center gap-3">
              <CompanyLogo name={job.company.name} src={logoFor(job.company)} size={40} />
              <div className="min-w-0">
                <div className="truncate font-medium">{job.company.name}</div>
                {job.companyFull.batch && <div className="text-xs text-muted-foreground">Y Combinator {job.companyFull.batch}</div>}
              </div>
            </div>
            {job.companyFull.oneLiner && <p className="mt-3 text-sm text-muted-foreground">{job.companyFull.oneLiner}</p>}
            <dl className="mt-3 space-y-1.5 text-sm">
              {job.companyFull.hqCity && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MapPin className="size-3.5" /> {job.companyFull.hqCity}
                  {job.companyFull.hqCountry ? `, ${job.companyFull.hqCountry}` : ""}
                </div>
              )}
              {job.companyFull.teamSize && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Users className="size-3.5" /> {nf(job.companyFull.teamSize)} people
                </div>
              )}
            </dl>
            <div className="mt-4 flex gap-2">
              <Button asChild variant="outline" size="sm" className="flex-1">
                <Link href={`/startups/company/${job.company.slug}`}>Company profile</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="flex-1">
                <Link href={`/jobs/company/${job.company.slug}`}>{nf(job.companyFull.remoteJobs)} open roles</Link>
              </Button>
            </div>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-3 text-lg font-semibold">Similar remote roles</h2>
          <div className="grid gap-2 md:grid-cols-2">
            {similar.map((j) => (
              <JobCard key={j.id} job={j} showSave={false} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
