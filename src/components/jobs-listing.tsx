import { and, eq, inArray } from "drizzle-orm";
import { Lock, MapPin } from "lucide-react";
import Link from "next/link";
import { after } from "next/server";
import { db, t } from "@/db";
import type { JobQuery } from "@/db/schema";
import { countryName, flag } from "@/lib/geo";
import { categoryName, levelName, nf, skillName, timeAgo, typeName } from "@/lib/format";
import { countJobs, enforceQuery, lastSweep, parseJobQuery, searchJobs } from "@/lib/jobs";
import { getShellCounts } from "@/lib/home";
import { getViewer } from "@/lib/session";
import { visitorGeo } from "@/lib/visitor";
import { REGION_BY_SLUG, SEGMENT_BY_SLUG } from "@/lib/taxonomy";
import { AlertButton } from "./alert-button";
import { JobCard } from "./job-card";
import { ActiveFilters, JobFilters, MobileFilters, SearchBar, SortSelect } from "./job-filters";
import { Pagination } from "./pagination";
import { EmptyState, ListCard } from "./surface";
import { PanelHeader, PanelInset } from "./chart-panel";
import { Alert, AlertAction, AlertTitle } from "./ui/alert";
import { Button } from "./ui/button";

import { withoutCdnKey } from "@/lib/cdn";
import { TrackEvent } from "./track-event";

type SP = Record<string, string | string[] | undefined>;

/** Shared listing for /jobs and every programmatic landing page. `fixed` is the page's own filter. */
export async function JobsListing({ searchParams: rawSearchParams, fixed = {}, basePath, heading, intro }: { searchParams: SP; fixed?: JobQuery; basePath: string; heading: React.ReactNode; intro?: React.ReactNode }) {
  const searchParams = withoutCdnKey(rawSearchParams);
  const { user, ent } = await getViewer();
  const requested = { ...parseJobQuery(searchParams), ...fixed };
  const { query, stripped } = enforceQuery(requested, ent);
  const alertUse = user ? { used: (await getShellCounts(user.id)).alerts, max: ent.features.maxAlerts } : null;
  // Fixed page filters (e.g. /jobs/remote-react uses skill) always apply, even for free users.
  Object.assign(query, fixed);
  const page = Math.min(500, Math.max(1, Number(searchParams.page) || 1));
  const { country: here } = await visitorGeo();
  // Offer "only roles open to you" when the visitor's country is known and nothing narrows by country yet.
  const offerHere = here && !query.country && !query.worldwide ? here : null;
  const [res, sweep, openHere] = await Promise.all([searchJobs(query, page), lastSweep(), offerHere ? countJobs({ ...query, country: offerHere.code }) : null]);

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

  // A search is the visitor narrowing the list themselves: a query or a filter beyond the page's own.
  const searched = page === 1 && Object.keys(parseJobQuery(searchParams)).some((k) => !(k in fixed));
  const searchProps = searched
    ? { list: basePath, query: !!query.q, category: query.category ?? null, where: query.country ?? (query.worldwide ? "worldwide" : null), results: res.total }
    : null;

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
    !fixed.region && query.region && { key: "region", label: REGION_BY_SLUG.get(query.region)?.name ?? query.region },
    !fixed.segment && query.segment && { key: "segment", label: SEGMENT_BY_SLUG.get(query.segment)?.name ?? query.segment },
  ].filter(Boolean) as { key: string; label: string }[];

  const params = Object.fromEntries(Object.entries(searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));

  return (
    <>
      {searchProps && <TrackEvent name="Search" props={searchProps} />}
      <PanelHeader
        wide
        title={heading}
        intro={intro}
        soundings={[res.total, ...(openHere ? [openHere] : [])]}
        meta={
          <>
            <span className="live-dot" aria-hidden />
            Live · {nf(res.total)} open{sweep?.finishedAt && ` · swept ${timeAgo(sweep.finishedAt)}`}
          </>
        }
      >
        <PanelInset className="mt-7 max-w-2xl p-1">
          <SearchBar defaultValue={query.q} />
        </PanelInset>
      </PanelHeader>
      <div className="mx-auto flex max-w-6xl gap-10 px-4 pt-10 pb-16">
        <JobFilters query={query} advanced={ent.features.advancedFilters} here={here?.code} />
        <div className="min-w-0 flex-1 space-y-4">
          <ActiveFilters chips={chips} />
          {offerHere && openHere != null && openHere < res.total && (
            <Alert>
              <MapPin />
              <AlertTitle className="font-normal">
                <span aria-hidden>{flag(offerHere.code)}</span> <span className="font-medium">{nf(openHere)}</span> of these are open to people in {offerHere.name}.
              </AlertTitle>
              <AlertAction>
                <Button asChild variant="outline" size="xs">
                  <Link href={`${basePath}?${new URLSearchParams({ ...Object.fromEntries(Object.entries(params).filter(([k, v]) => v != null && k !== "page")), country: offerHere.code } as Record<string, string>)}`}>Show only those</Link>
                </Button>
              </AlertAction>
            </Alert>
          )}
          {stripped.length > 0 && (
            <Alert>
              <Lock className="text-tint-ink" />
              <AlertTitle className="font-normal">Salary, technology and department filters are part of Premium.</AlertTitle>
              <AlertAction>
                <Button asChild variant="outline" size="xs">
                  <Link href="/pricing">Unlock</Link>
                </Button>
              </AlertAction>
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{nf(res.total)}</span> {res.total === 1 ? "open role" : "open roles"}
            </p>
            <div className="flex items-center gap-2">
              <MobileFilters query={query} advanced={ent.features.advancedFilters} here={here?.code} />
              <AlertButton query={query} defaultName={query.q ? `${query.q} jobs` : (categoryName(query.category ?? null) ?? "Remote jobs")} signedIn={!!user} canSaveSearch={ent.features.savedSearches > 0} alerts={alertUse} />
              <SortSelect value={query.sort} hasQuery={!!query.q} advanced={ent.features.advancedFilters} />
            </div>
          </div>
          {res.jobs.length ? (
            <ListCard>
              {res.jobs.map((j) => (
                <JobCard key={j.id} job={j} saved={savedIds.has(j.id)} />
              ))}
            </ListCard>
          ) : (
            <EmptyState>
              Nothing open matches these filters right now. Remove one, or{" "}
              <Link href={basePath} className="text-foreground underline underline-offset-4">
                start over
              </Link>
              .
            </EmptyState>
          )}
          <Pagination page={res.page} pages={Math.min(res.pages, 500)} basePath={basePath} params={params} />
        </div>
      </div>
    </>
  );
}
