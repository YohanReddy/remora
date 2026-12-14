import Link from "next/link";
import { CompanyLogo } from "./company-logo";
import { Pagination } from "./pagination";
import { StartupFilters } from "./startup-filters";
import { EmptyState, ListCard } from "./surface";
import { PanelHeader } from "./chart-panel";
import { logoFor, parseCompanyQuery, searchCompanies, type CompanyQuery } from "@/lib/companies";
import { flag } from "@/lib/geo";
import { nf } from "@/lib/format";

import { withoutCdnKey } from "@/lib/cdn";

type SP = Record<string, string | string[] | undefined>;

export async function StartupsListing({ searchParams: rawSearchParams, fixed = {}, basePath, heading, intro }: { searchParams: SP; fixed?: CompanyQuery; basePath: string; heading: string; intro?: React.ReactNode }) {
  const searchParams = withoutCdnKey(rawSearchParams);
  const query = { ...parseCompanyQuery(searchParams), ...fixed };
  const page = Math.min(300, Math.max(1, Number(searchParams.page) || 1));
  const res = await searchCompanies(query, page);
  const params = Object.fromEntries(Object.entries(searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return (
    <>
    <PanelHeader wide title={heading} intro={intro} soundings={[res.total]} meta={<span>{nf(res.total)} {res.total === 1 ? "startup" : "startups"}</span>} />
    <div className="mx-auto max-w-6xl px-4 pt-10 pb-16">
      <StartupFilters query={query} fixed={Object.keys(fixed) as (keyof CompanyQuery)[]} />
      <p className="mt-5 mb-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{nf(res.total)}</span> {res.total === 1 ? "startup" : "startups"}
      </p>
      {res.companies.length ? (
      <ListCard>
        {res.companies.map((c) => (
          <Link key={c.id} href={`/startups/company/${c.slug}`} className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-subtle">
            <CompanyLogo name={c.name} src={logoFor(c)} size={36} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium">{c.name}</span>
                {c.batch && <span className="hidden shrink-0 rounded bg-muted px-1.5 font-mono text-[10.5px] text-muted-foreground sm:inline">YC {c.batch.replace(/(Winter|Summer|Spring|Fall) (\d{4})/, (_m, s: string, y: string) => `${s[0]}${y.slice(2)}`)}</span>}
              </div>
              <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{c.oneLiner ?? c.industry ?? ""}</p>
            </div>
            <div className="hidden w-40 shrink-0 truncate text-[13px] text-muted-foreground md:block">
              {c.countryCode && <span className="mr-1.5">{flag(c.countryCode)}</span>}
              {c.hqCity ?? ""}
            </div>
            <div className="hidden w-20 shrink-0 text-right font-mono text-[11px] text-muted-foreground sm:block">{c.teamSize ? `${nf(c.teamSize)} ppl` : ""}</div>
            <div className="w-24 shrink-0 text-right text-[13px]">
              {c.remoteJobs > 0 ? (
                <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
                  <span className="size-1.5 rounded-full bg-live" aria-hidden />
                  {nf(c.remoteJobs)} roles
                </span>
              ) : c.isHiring ? (
                <span className="text-muted-foreground">Hiring</span>
              ) : null}
            </div>
          </Link>
        ))}
      </ListCard>
      ) : (
        <EmptyState>No startups match these filters. Try a broader search.</EmptyState>
      )}
      <Pagination page={res.page} pages={Math.min(res.pages, 300)} basePath={basePath} params={params} />
    </div>
    </>
  );
}
