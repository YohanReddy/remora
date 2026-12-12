import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { CompanyLogo } from "./company-logo";
import { HalftoneChart } from "./halftone";
import { logoFor } from "@/lib/companies";
import { nf, remoteLabel, timeAgo } from "@/lib/format";
import type { HomeData } from "@/lib/home";
import { jobPath, type JobCard } from "@/lib/jobs";
import { cn } from "@/lib/utils";

type Blip = { key: string; label: string; value: string; href: string; size: number; dist: number; live: boolean; field?: boolean };

const WEEK_HOURS = 7 * 24;

/**
 * Each search is a blip on the sea chart: its size is how many new jobs it has, and its distance from the centre
 * how long ago the newest one was posted (closer = fresher). Followed companies get one blip between them.
 */
function searchBlips(data: HomeData): Blip[] {
  const now = Date.now();
  const blips: Blip[] = data.watches.map((w) => {
    const hours = w.newestAt ? (now - w.newestAt.getTime()) / 3_600_000 : Infinity;
    return {
      key: w.key,
      label: w.name,
      value: nf(w.fresh),
      href: w.href,
      size: Math.min(112, 40 + Math.sqrt(w.fresh) * 9),
      dist: w.fresh ? 0.3 + 0.55 * Math.min(1, hours / WEEK_HOURS) : 0.9,
      live: w.fresh > 0,
    };
  });
  if (data.followedTotal) {
    blips.push({
      key: "companies",
      label: "Followed companies",
      value: nf(data.companyFresh),
      href: "/account/companies",
      size: Math.min(112, 40 + Math.sqrt(data.companyFresh) * 9),
      dist: data.companyFresh ? 0.55 : 0.9,
      live: data.companyFresh > 0,
    });
  }
  return blips;
}

/** Before the user has searches of their own: the biggest fields hiring, as faint soundings to start from. */
function fieldBlips(data: HomeData): Blip[] {
  const max = Math.max(1, ...data.fields.map((f) => f.n));
  return data.fields.map((f, i) => ({
    key: f.slug,
    label: f.name,
    value: nf(f.n),
    href: `/jobs/remote-${f.slug}`,
    size: 40,
    dist: 0.35 + 0.5 * (1 - f.n / max) + (i % 2) * 0.05,
    live: false,
    field: true,
  }));
}

export function SonarDashboard({ data, dock }: { data: HomeData; dock: React.ReactNode }) {
  const { visit, sweptAt, watches, totalFresh, matches, newest, saved, followedTotal, companyFresh, recent, resume, fields } = data;
  const hasWatches = watches.length > 0;
  const blips = hasWatches || followedTotal ? searchBlips(data) : fieldBlips(data);
  const catchJobs = (hasWatches ? matches.map((m) => m.job) : newest).slice(0, 5);

  return (
    <div className="p-2 sm:p-3">
      {/* The sea chart: navigation, headline and the sonar all live on it. */}
      <section className="hero-panel relative isolate overflow-hidden rounded-[22px] sm:rounded-[28px]">
        <HalftoneChart className="hero-chart absolute inset-0 -z-10 size-full" soundings={fields.map((f) => f.n)} />
        {dock}
        <div className="flex flex-col gap-6 px-6 pt-6 pb-10 sm:px-10 lg:flex-row lg:items-center lg:gap-10 lg:pb-12">
          <div className="hero-copy lg:w-[26rem] lg:shrink-0">
            <p className="font-mono text-[11.5px] tracking-[0.06em] uppercase opacity-90">
              {hasWatches ? `New ${visit.label}` : "Your sonar"}
              {sweptAt && ` · swept ${timeAgo(sweptAt)}`}
            </p>
            <h1 className="mt-4 font-serif text-[3.2rem] leading-[0.95] tracking-[-0.02em] text-balance sm:text-[4.4rem]">
              {hasWatches ? (
                <>
                  {nf(totalFresh)} new {totalFresh === 1 ? "ping" : "pings"} on your sonar.
                </>
              ) : (
                "Nothing on your sonar yet."
              )}
            </h1>
            <p className="mt-4 text-[15.5px] leading-relaxed font-medium opacity-95">
              {hasWatches
                ? "Each blip is one of your searches. Bigger means more new jobs; closer to the centre means fresher."
                : "These are the fields hiring most right now. Save any search as an alert and it appears here as a blip, with its new jobs counted every time you come back."}
            </p>
            <form action="/jobs" className="mt-7 flex gap-1.5 rounded-2xl bg-card p-1.5 text-foreground shadow-[0_10px_30px_-12px_rgb(60_20_10/0.5)]">
              <label htmlFor="sonar-q" className="sr-only">
                Search jobs
              </label>
              <input id="sonar-q" name="q" placeholder="Search jobs, e.g. rust" className="min-w-0 flex-1 bg-transparent px-3 text-[15px] outline-none placeholder:text-muted-foreground" />
              <button type="submit" className="h-10 rounded-xl bg-foreground px-4 text-sm font-semibold text-background transition-opacity hover:opacity-90">
                Ping
              </button>
            </form>
          </div>
          <div className="flex w-full flex-1 flex-col">
            <Radar blips={blips} />
            {/* On a phone the radar is too small for its labels to clear each other; list them underneath instead. */}
            <ul className="mt-4 grid grid-cols-2 gap-1.5 sm:hidden">
              {blips.map((b) => (
                <li key={b.key}>
                  <Link href={b.href} className="hero-pill flex items-baseline justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold">
                    <span className="truncate">{b.label}</span>
                    <span className="font-mono font-normal opacity-80">{b.value}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-2 pt-10 pb-16 sm:px-4">
        {/* What surfaced */}
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-xl font-semibold tracking-[-0.02em]">
            {hasWatches ? "Today's catch" : "Newest on company boards"}
            {hasWatches && matches[0] && <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">from {matches[0].via}</span>}
          </h2>
          <Link href={hasWatches ? watches[0].href : "/jobs"} className="inline-flex shrink-0 items-center gap-1 text-sm text-tint-ink hover:underline">
            {hasWatches ? `All ${nf(totalFresh)}` : "All jobs"} <ArrowRight className="size-3.5" />
          </Link>
        </div>
        {catchJobs.length ? (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {catchJobs.map((job) => (
              <CatchCard key={job.id} job={job} />
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border px-5 py-6 text-sm text-muted-foreground">Your searches are quiet {visit.label}. New matches surface here as boards are swept.</p>
        )}

        {/* One line each on everything else */}
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Tile href="/account/saved" figure={nf(saved.total)}>
            {saved.total ? (
              <>
                saved {saved.total === 1 ? "job" : "jobs"}
                {saved.closed > 0 ? <>, <span className="text-foreground">{saved.closed} closed</span> since you saved them</> : ", all still open"}
              </>
            ) : (
              "saved jobs. Bookmark a job to see if it closes."
            )}
          </Tile>
          <Tile href="/account/companies" figure={followedTotal ? `+${nf(companyFresh)}` : "0"} live={companyFresh > 0}>
            {followedTotal ? `new roles at the ${nf(followedTotal)} ${followedTotal === 1 ? "company" : "companies"} you follow` : "companies followed. Follow one to see when it posts."}
          </Tile>
          <Tile href={resume.valuation ? `/resume-worth/${resume.valuation.publicId}` : "/resume-worth"} figure={resume.valuation ? `$${Math.round(resume.valuation.valueUsd / 1000)}k` : "$?"}>
            {resume.valuation ? "what your resume is worth on the market" : "Find out what your resume is worth"}
            {resume.check && <span className="text-foreground"> · ATS {resume.check.score}</span>}
          </Tile>
        </div>

        {recent.length > 0 && (
          <section className="mt-12">
            <h2 className="text-sm font-semibold">Recently viewed</h2>
            <ul className="mt-3 divide-y border-y">
              {recent.map((job) => (
                <li key={job.id} className="group relative flex items-center gap-3 py-2.5">
                  <CompanyLogo name={job.company.name} src={logoFor(job.company)} size={24} />
                  <Link href={jobPath(job)} className="min-w-0 flex-1 truncate text-[14px] after:absolute after:inset-0 group-hover:text-tint-ink">
                    {job.title} <span className="text-muted-foreground">· {job.company.name}</span>
                  </Link>
                  {/* When you looked, not when it was posted: under "Recently viewed" a posting age read as a view time. */}
                  <span className="font-mono text-[11px] text-muted-foreground">viewed {timeAgo(job.viewedAt)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/** Range rings, a slow sweep, and one link per blip. Positions are percentages of a square so it scales. */
function Radar({ blips }: { blips: Blip[] }) {
  const n = Math.max(1, blips.length);
  return (
    <div className="@container relative mx-auto aspect-square w-full max-w-[34rem] flex-1">
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full text-[var(--hero-fg)]" aria-hidden>
        <g fill="none" stroke="currentColor" strokeOpacity="0.5" strokeWidth="0.6">
          <circle cx="100" cy="100" r="30" />
          <circle cx="100" cy="100" r="60" />
          <circle cx="100" cy="100" r="92" strokeDasharray="1.5 3" />
          <line x1="8" y1="100" x2="192" y2="100" />
          <line x1="100" y1="8" x2="100" y2="192" />
        </g>
        <g className="sonar-sweep">
          <path d="M100 100 L100 8 A92 92 0 0 1 165 35 Z" fill="currentColor" fillOpacity="0.1" />
        </g>
        <circle cx="100" cy="100" r="2" fill="currentColor" />
      </svg>
      <span className="absolute top-1/2 left-1/2 mt-2 -translate-x-1/2 font-mono text-[10.5px] opacity-80">you</span>
      {blips.map((b, i) => {
        const angle = ((-40 + (i * 360) / n + (i % 2) * 14) * Math.PI) / 180;
        const x = 50 + Math.sin(angle) * b.dist * 44;
        const y = 50 - Math.cos(angle) * b.dist * 44;
        return (
          <Link
            key={b.key}
            href={b.href}
            aria-label={`${b.label}: ${b.value}`}
            className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5"
            style={{ left: `${x}%`, top: `${y}%` }}
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-full font-serif leading-none transition-transform group-hover:scale-105",
                b.live ? "bg-[var(--hero-fg)] text-[var(--hero-deep)] shadow-[0_0_0_7px_rgb(255_247_242/0.14)]" : "border border-[var(--hero-fg)]/60 text-[var(--hero-fg)]",
              )}
              // Sizes are drawn for a full 544px radar and scale down with it (cqw = 1% of the radar's width).
              style={{ width: `max(30px, ${(b.size / 5.44).toFixed(2)}cqw)`, height: `max(30px, ${(b.size / 5.44).toFixed(2)}cqw)`, fontSize: `max(13px, ${((b.size * 0.32) / 5.44).toFixed(2)}cqw)` }}
            >
              {b.field ? <ArrowUpRight className="size-4" /> : b.value}
            </span>
            <span className="hero-pill hidden max-w-52 truncate rounded-md px-2 py-0.5 text-[12.5px] font-semibold whitespace-nowrap sm:inline">
              {b.label}
              {b.field && <span className="ml-1 font-mono font-normal opacity-80">{b.value}</span>}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

function CatchCard({ job }: { job: JobCard }) {
  return (
    <li className="group relative flex min-h-36 flex-col gap-2.5 rounded-2xl border bg-card p-4 transition-colors hover:border-foreground/20">
      <div className="flex items-center justify-between">
        <CompanyLogo name={job.company.name} src={logoFor(job.company)} size={30} />
        <span className="font-mono text-[11px] text-muted-foreground">{timeAgo(job.postedAt ?? job.firstSeenAt).replace(" ago", "")}</span>
      </div>
      <Link href={jobPath(job)} className="line-clamp-2 text-[14.5px] leading-snug font-semibold after:absolute after:inset-0 group-hover:text-tint-ink">
        {job.title}
      </Link>
      <p className="mt-auto truncate text-[12.5px] text-muted-foreground">
        {job.company.name} · {remoteLabel(job)}
      </p>
    </li>
  );
}

function Tile({ href, figure, live, children }: { href: string; figure: string; live?: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-4 rounded-2xl border px-5 py-4 transition-colors hover:bg-subtle">
      <span className={cn("tabular font-serif text-[2.6rem] leading-none tracking-[-0.02em]", live && "text-brand")}>{figure}</span>
      <span className="text-[13.5px] leading-snug text-muted-foreground">{children}</span>
    </Link>
  );
}
