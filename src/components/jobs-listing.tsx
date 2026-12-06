import { and, eq, inArray } from "drizzle-orm";
import { Lock } from "lucide-react";
import Link from "next/link";
import { after } from "next/server";
import { db, t } from "@/db";
import type { JobQuery } from "@/db/schema";
import { countryName } from "@/lib/geo";
import { categoryName, levelName, nf, skillName, typeName } from "@/lib/format";
import { enforceQuery, parseJobQuery, searchJobs } from "@/lib/jobs";
import { getViewer } from "@/lib/session";
import { AlertButton } from "./alert-button";
import { JobCard } from "./job-card";
import { ActiveFilters, JobFilters, MobileFilters, SearchBar, SortSelect } from "./job-filters";
import { Pagination } from "./pagination";

type SP = Record<string, string | string[] | undefined>;

/** Shared listing for /jobs and every programmatic landing page. `fixed` is the page's own filter. */
export async function JobsListing({ searchParams, fixed = {}, basePath, heading, intro }: { searchParams: SP; fixed?: JobQuery; basePath: string; heading: React.ReactNode; intro?: React.ReactNode }) {
  const { user, ent } = await getViewer();
  const requested = { ...parseJobQuery(searchParams), ...fixed };
  const { query, stripped } = enforceQuery(requested, ent);
  // Fixed page filters (e.g. /jobs/remote-react uses skill) always apply, even for free users.
  Object.assign(query, fixed);
  const page = Math.min(500, Math.max(1, Number(searchParams.page) || 1));
  const res = await searchJobs(query, page);

  let savedIds = new Set<number>();
  if (user && res.jobs.length) {
    const rows = await db
      .select({ id: t.savedJobs.jobId })
      .from(t.savedJobs)
      .where(and(eq(t.savedJobs.userId, user.id), inArray(t.savedJobs.jobId, res.jobs.map((j) => j.id))));
    savedIds = new Set(rows.map((r) => r.id));
  }
  if (query.q && page === 1) {
    after(() => db.insert(t.searchLogs).values({ q: query.q!.toLowerCase(), filters: query, results: res.total, userId: user?.id ?? null }).catch(() => {}));
  }

  const chips = [
    !fixed.q && query.q && { key: "q", label: `“${query.q}”` },
    !fixed.category && query.category && { key: "category", label: categoryName(query.category)! },
    !fixed.country && query.country && { key: "country", label: `From ${countryName(query.country)}` },
    query.worldwide && { key: "worldwide", label: "Worldwide" },
    query.level && !fixed.level && { key: "level", label: levelName(query.level)! },
    query.type && { key: "type", label: typeName(query.type)! },
    query.posted && { key: "posted", label: `Last ${query.posted}` },
    query.minSalary && { key: "minSalary", label: `$${Math.round(query.minSalary / 1000)}k+` },
    query.skill && !fixed.skill && { key: "skill", label: skillName(query.skill) },
    query.department && { key: "department", label: query.department },
    query.remote && { key: "remote", label: query.remote === "any" ? "Remote + hybrid" : "Hybrid" },
  ].filter(Boolean) as { key: string; label: string }[];

  const params = Object.fromEntries(Object.entries(searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
        {intro && <div className="max-w-3xl text-sm text-muted-foreground">{intro}</div>}
      </div>
      <div className="flex gap-8">
        <JobFilters query={query} advanced={ent.features.advancedFilters} />
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex gap-2">
            <SearchBar defaultValue={query.q} />
            <MobileFilters query={query} advanced={ent.features.advancedFilters} />
          </div>
          <ActiveFilters chips={chips} />
          {stripped.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg border bg-subtle px-3 py-2 text-sm">
              <Lock className="size-4 text-muted-foreground" />
              Salary, technology and department filters are part of Premium.
              <Link href="/pricing" className="ml-auto font-medium text-brand hover:underline">
                Unlock
              </Link>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="tabular text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{nf(res.total)}</span> {res.total === 1 ? "job" : "jobs"}
            </p>
            <div className="flex items-center gap-2">
              <AlertButton query={query} defaultName={query.q ? `${query.q} jobs` : (categoryName(query.category ?? null) ?? "Remote jobs")} signedIn={!!user} canSaveSearch={ent.features.savedSearches > 0} />
              <SortSelect value={query.sort} hasQuery={!!query.q} advanced={ent.features.advancedFilters} />
            </div>
          </div>
          {res.jobs.length ? (
            <div className="space-y-2">
              {res.jobs.map((j) => (
                <JobCard key={j.id} job={j} saved={savedIds.has(j.id)} />
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              No active jobs match these filters. Try removing a filter or{" "}
              <Link href={basePath} className="underline">
                reset
              </Link>
              .
            </div>
          )}
          <Pagination page={res.page} pages={Math.min(res.pages, 500)} basePath={basePath} params={params} />
        </div>
      </div>
    </div>
  );
}
