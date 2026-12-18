import { ChartPanel, PanelInset } from "@/components/chart-panel";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { after } from "next/server";
import { and, eq } from "drizzle-orm";
import { ArrowRight, ArrowUpRight, Bell, CircleSlash, Globe, Lock } from "lucide-react";
import { db, t } from "@/db";
import { CompanyLogo } from "@/components/company-logo";
import { JobCard } from "@/components/job-card";
import { SaveJobButton } from "@/components/save-job-button";
import { SignupForm } from "@/components/signup-form";
import { TrackEvent } from "@/components/track-event";
import { ShareButtons } from "@/components/share-button";
import { Button } from "@/components/ui/button";
import { ListCard, SectionHeading } from "@/components/surface";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { trackView } from "@/lib/analytics";
import { logoFor } from "@/lib/companies";
import { categoryName, formatDate, formatSalary, levelName, nf, remoteLabel, skillName, timeAgo, typeName } from "@/lib/format";
import { countryName, eligibility } from "@/lib/geo";
import { getJob, jobPath, parseJobParam, isStale, similarJobs } from "@/lib/jobs";
import { type AlertPreset, signupHref } from "@/lib/job-query";
import { getViewer } from "@/lib/session";
import { absUrl } from "@/lib/site";
import { visitorGeo } from "@/lib/visitor";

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
    ...pageMeta(jobPath(job), "article"),
    robots: job.status === "active" ? undefined : { index: false, follow: true },
  };
}

/** [blur px, mask start %, mask end %] for the signed-out description fade. */
const PROGRESSIVE_BLUR: [number, number, number][] = [
  [0.5, 0, 12],
  [1, 6, 24],
  [2, 14, 36],
  [4, 24, 50],
  [8, 36, 66],
];

const EMPLOYMENT_SCHEMA: Record<string, string> = { full_time: "FULL_TIME", part_time: "PART_TIME", contract: "CONTRACTOR", internship: "INTERN", temporary: "TEMPORARY" };

export default async function JobPage({ params }: PageProps<"/job/[slug]">) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) notFound();
  const { job, user, ent } = r;
  if (slug !== `${job.slug}-${job.publicId}`) permanentRedirect(jobPath(job));

  const [similar, saved, geo] = await Promise.all([
    similarJobs(job),
    user ? db.query.savedJobs.findFirst({ where: and(eq(t.savedJobs.userId, user.id), eq(t.savedJobs.jobId, job.id)) }) : null,
    visitorGeo(),
  ]);
  // "Can I do this from where I am?" - the first question on a remote job, answered from the visitor's location.
  const here = geo.country;
  const fit = eligibility(job, here?.code);
  const h = await headers();
  after(() => trackView("job", job.id, user?.id ?? null, h).catch(() => {}));

  const salary = formatSalary(job);
  const active = job.status === "active";
  const posted = job.postedAt ?? job.firstSeenAt;
  const stale = isStale(posted);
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

  const level = levelName(job.experienceLevel);
  const type = typeName(job.employmentType);
  const facts = [
    ["Where", remoteLabel(job)],
    fit && here && ["From " + here.name, fit === "yes" ? "Open to you" : fit === "no" ? "Not listed" : "Not stated"],
    ["Salary", salary || "Not listed"],
    level && ["Level", level],
    type && ["Type", type],
    ["Posted", formatDate(posted)],
    ["Verified", timeAgo(job.lastSeenAt)],
  ].filter(Boolean) as [string, string][];
  const sourceName = job.source[0].toUpperCase() + job.source.slice(1);

  // The job's field when it has a real one, otherwise its company.
  const alikeAlert: AlertPreset =
    job.category && job.category !== "other"
      ? { name: `Remote ${categoryName(job.category)} jobs`, query: `category=${job.category}` }
      : { name: `New jobs at ${job.company.name}`, query: `company=${encodeURIComponent(job.company.slug)}` };

  const apply = ent.features.applyLinks ? (
    job.applyUrl ? (
      <Button asChild size="lg" className="h-10 w-full">
        <a href={job.applyUrl} target="_blank" rel="noopener nofollow">
          <span className="min-w-0 truncate">Apply on {job.company.name}</span>
          <ArrowUpRight className="shrink-0" />
        </a>
      </Button>
    ) : (
      <Button size="lg" disabled className="h-10 w-full">Applications closed</Button>
    )
  ) : !user ? (
    // Signed out: applying needs a free account.
    <div className="flex flex-col gap-1.5">
      <Button asChild size="lg" className="h-10 w-full">
        <Link href={`/signup?next=${encodeURIComponent(jobPath(job))}`}>
          <Lock /> Sign up free to apply
        </Link>
      </Button>
      <Button asChild variant="ghost" size="lg" className="h-10 w-full">
        <Link href={`/login?next=${encodeURIComponent(jobPath(job))}`}>Have an account? Sign in</Link>
      </Button>
    </div>
  ) : (
    <Button asChild size="lg" className="h-10 w-full">
      <Link href={`/pricing?from=apply`}>
        <Lock /> Unlock to apply
      </Link>
    </Button>
  );

  return (
    <>
      <TrackEvent name="Job View" props={{ category: job.category ?? "other", locked: !ent.features.applyLinks, signedIn: !!user }} />
      {!ent.features.applyLinks && active && <TrackEvent name="Paywall View" props={{ wall: "apply" }} />}
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
      <ChartPanel soundings={[job.companyFull.remoteJobs, ...(job.salaryMax ? [Math.round(job.salaryMax / 1000)] : [])]}>
        <div className="mx-auto max-w-6xl px-6 pt-4 pb-10 sm:px-10 sm:pt-8 sm:pb-14">
          <nav className="flex items-center gap-1.5 font-mono text-[11.5px] tracking-[0.06em] uppercase opacity-90" aria-label="Breadcrumb">
            <Link href="/jobs" className="hover:underline">Jobs</Link>
            {job.category && (
              <>
                <span aria-hidden>/</span>
                <Link href={`/jobs/remote-${job.category}`} className="hover:underline">{categoryName(job.category)}</Link>
              </>
            )}
          </nav>
          <div className="mt-6 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
            <div className="hero-copy min-w-0 max-w-3xl">
              <span className="inline-flex rounded-xl bg-card p-1.5 shadow-[0_10px_30px_-12px_rgb(60_20_10/0.5)]">
                <CompanyLogo name={job.company.name} src={logoFor(job.company)} size={44} />
              </span>
              <h1 className="mt-5 font-serif text-[2.6rem] leading-[0.98] tracking-[-0.02em] text-balance sm:text-[3.6rem]">{job.title}</h1>
              <p className="mt-4 text-[15.5px] font-medium opacity-95">
                <Link href={`/startups/company/${job.company.slug}`} className="underline decoration-current/40 underline-offset-4 hover:decoration-current">
                  {job.company.name}
                </Link>
                {" · "}
                {remoteLabel(job)}
                {salary && <> · {salary}</>}
              </p>
              {active && (
                <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11.5px] opacity-90">
                  <span className="live-dot" aria-hidden />
                  <span>Still open</span>
                  <span aria-hidden>·</span>
                  <span>verified on {job.company.name}&apos;s {sourceName} board {timeAgo(job.lastSeenAt)}</span>
                  {stale && (
                    <>
                      <span aria-hidden>·</span>
                      <span>posted {timeAgo(posted)}, so it may be an evergreen listing</span>
                    </>
                  )}
                </p>
              )}
            </div>
            <div className="w-full shrink-0 sm:w-72">
              <PanelInset>{apply}</PanelInset>
            </div>
          </div>
        </div>
      </ChartPanel>
      <div className="mx-auto max-w-6xl px-4 pt-10 pb-16">
      {!active && (
        <Alert className="mb-8">
          <CircleSlash />
          <AlertTitle>This role is closed.</AlertTitle>
          <AlertDescription>It came down from {job.company.name}&apos;s job board {timeAgo(job.expiredAt)}. Similar open roles are below.</AlertDescription>
        </Alert>
      )}
      <div className="grid gap-10 lg:grid-cols-[1fr_300px] lg:gap-14">
        <article className="min-w-0">
          {active && fit === "no" && here && (
            <Alert className="mb-6">
              <Globe />
              <AlertTitle>{here.name} isn&apos;t on this role&apos;s list.</AlertTitle>
              <AlertDescription>
                The company hires for it in {job.countries.length > 3 ? `${job.countries.length} countries` : job.countries.map(countryName).join(", ")}.{" "}
                <Link href={`/jobs/country/${here.slug}${job.category ? `?category=${job.category}` : ""}`} className="font-medium text-foreground">
                  {categoryName(job.category) ?? "Remote"} roles open to {here.name}
                </Link>
              </AlertDescription>
            </Alert>
          )}

          {job.skills.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {job.skills.map((s) => (
                <Link key={s} href={`/jobs/remote-${s}`} className="rounded-md bg-muted px-2 py-0.5 text-[13px] text-foreground/80 transition-colors hover:bg-accent hover:text-foreground">
                  {skillName(s)}
                </Link>
              ))}
            </div>
          )}

          <div className={job.skills.length ? "mt-8 border-t pt-8" : ""}>
            {job.descriptionHtml ? (
              <div className="prose-job" dangerouslySetInnerHTML={{ __html: job.descriptionHtml }} />
            ) : !job.descriptionPreview.trim() ? (
              <Card className="rounded-2xl bg-subtle text-center [--card-spacing:--spacing(6)]">
                <CardHeader>
                  <CardTitle className="font-semibold">The full description is on {job.company.name}&apos;s job board.</CardTitle>
                  <CardDescription className="mx-auto max-w-md">
                    {job.company.name}&apos;s {sourceName} board didn&apos;t share the text with us yet. We re-read it several times a day.
                  </CardDescription>
                </CardHeader>
                {!ent.features.applyLinks && (
                  <CardContent className="flex flex-col items-center gap-3">
                    <Button asChild size="lg" className="px-4">
                      <Link href="/pricing">See plans for the direct link</Link>
                    </Button>
                  </CardContent>
                )}
              </Card>
            ) : (
              <div className="relative">
                {job.descriptionTruncated && !user ? (
                  // Signed out: a clear opening, the rest blurred under a free sign-up.
                  <div className="relative">
                    <p className="prose-job whitespace-pre-line select-none">{job.descriptionPreview}</p>
                    {/* Progressive blur: stacked layers, each masked to start a little lower and blur a little harder. */}
                    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-20 bottom-0">
                      {PROGRESSIVE_BLUR.map(([px, from, to]) => (
                        <div
                          key={px}
                          className="absolute inset-0"
                          style={{
                            backdropFilter: `blur(${px}px)`,
                            WebkitBackdropFilter: `blur(${px}px)`,
                            maskImage: `linear-gradient(to bottom, transparent ${from}%, black ${to}%)`,
                            WebkitMaskImage: `linear-gradient(to bottom, transparent ${from}%, black ${to}%)`,
                          }}
                        />
                      ))}
                      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-background/40 via-60% to-background" />
                    </div>
                    <div className="absolute inset-x-0 top-[max(3.5rem,calc(100%-17rem))] flex justify-center px-2">
                      <Card className="w-full max-w-md rounded-2xl text-center shadow-[0_20px_50px_-20px_rgb(60_20_10/0.35)] [--card-spacing:--spacing(6)]">
                        <CardHeader>
                          <CardTitle className="font-semibold">Read the full description, free.</CardTitle>
                          <CardDescription>Make an account to see every role in full.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col items-center gap-3">
                          <Button asChild size="lg" className="px-5">
                            <Link href={`/signup?next=${encodeURIComponent(jobPath(job))}`}>Sign up free</Link>
                          </Button>
                          <p className="text-xs text-muted-foreground">
                            Have an account? <Link href={`/login?next=${encodeURIComponent(jobPath(job))}`} className="text-foreground underline underline-offset-4">Sign in</Link>
                          </p>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                ) : (
                  <p className="prose-job whitespace-pre-line">{job.descriptionPreview}</p>
                )}
                {job.descriptionTruncated && user && (
                  <div className="relative mt-2">
                    <div className="pointer-events-none absolute -top-24 h-24 w-full bg-gradient-to-b from-transparent to-background" />
                    <Card className="rounded-2xl bg-subtle text-center [--card-spacing:--spacing(6)]">
                      <CardHeader>
                        <CardTitle className="font-semibold">The rest is on the other side of Premium.</CardTitle>
                        <CardDescription className="mx-auto max-w-md">Full descriptions, the direct apply link, founder profiles and advanced filters, from $6/week.</CardDescription>
                      </CardHeader>
                      <CardContent className="flex flex-col items-center gap-3">
                        <Button asChild size="lg" className="px-4">
                          <Link href="/pricing">See plans</Link>
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>
            )}
          </div>
          <p className="mt-10 border-t pt-4 text-xs text-muted-foreground">
            Read from {job.company.name}&apos;s public {sourceName} job board · first seen {formatDate(job.firstSeenAt)}.{" "}
            <Link href={`/corrections?company=${job.company.slug}`} className="underline underline-offset-4 hover:text-foreground">Report an issue</Link>
          </p>
        </article>

        <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <Card className="rounded-2xl">
            <CardContent>
            <div className="flex items-center gap-2">
              <SaveJobButton jobId={job.id} saved={!!saved} withLabel />
              <ShareButtons url={absUrl(jobPath(job))} title={`${job.title} at ${job.company.name}`} />
            </div>
            <dl className="mt-3 divide-y border-t text-sm">
              {facts.map(([k, v]) => (
                <div key={k} className="flex items-baseline justify-between gap-4 py-2.5">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            </CardContent>
          </Card>

          {!user && (
            <Card className="rounded-2xl">
              <CardContent>
                <div className="font-medium">Get jobs like this by email</div>
                <p className="mt-1 mb-4 text-sm text-muted-foreground">Free account, one alert. First matches within the hour, then new roles every morning.</p>
                <SignupForm
                  next={jobPath(job)}
                  cta="Sign up"
                  choices={[
                    alikeAlert,
                    ...(alikeAlert.query.startsWith("company=") ? [] : [{ name: `New jobs at ${job.company.name}`, query: `company=${encodeURIComponent(job.company.slug)}` }]),
                  ]}
                />
              </CardContent>
            </Card>
          )}

          <Card className="rounded-2xl">
            <CardContent>
            <div className="flex items-center gap-3">
              <CompanyLogo name={job.company.name} src={logoFor(job.company)} size={36} />
              <div className="min-w-0">
                <div className="truncate font-medium">{job.company.name}</div>
                <div className="truncate text-xs text-muted-foreground">
                  {[job.companyFull.hqCity, job.companyFull.teamSize && `${nf(job.companyFull.teamSize)} people`, job.companyFull.batch && `YC ${job.companyFull.batch}`].filter(Boolean).join(" · ")}
                </div>
              </div>
            </div>
            {job.companyFull.oneLiner && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{job.companyFull.oneLiner}</p>}
            <div className="mt-4 flex flex-col gap-1.5 text-sm">
              <Link href={`/jobs/company/${job.company.slug}`} className="group inline-flex items-center justify-between font-medium">
                {nf(job.companyFull.remoteJobs)} open remote roles <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link href={`/startups/company/${job.company.slug}`} className="group inline-flex items-center justify-between text-muted-foreground hover:text-foreground">
                Company profile <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
            </CardContent>
          </Card>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-16 border-t pt-10">
          <SectionHeading title="Similar remote roles" />
          <ListCard>
            {similar.map((j) => (
              <JobCard key={j.id} job={j} showSave={false} />
            ))}
          </ListCard>
        </section>
      )}
      </div>
    </>
  );
}
