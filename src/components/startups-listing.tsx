import Link from "next/link";
import { CompanyLogo } from "./company-logo";
import { Pagination } from "./pagination";
import { StartupFilters } from "./startup-filters";
import { logoFor, parseCompanyQuery, searchCompanies, type CompanyQuery } from "@/lib/companies";
import { flag } from "@/lib/geo";
import { nf } from "@/lib/format";

type SP = Record<string, string | string[] | undefined>;

export async function StartupsListing({ searchParams, fixed = {}, basePath, heading, intro }: { searchParams: SP; fixed?: CompanyQuery; basePath: string; heading: string; intro?: React.ReactNode }) {
  const query = { ...parseCompanyQuery(searchParams), ...fixed };
  const page = Math.min(300, Math.max(1, Number(searchParams.page) || 1));
  const res = await searchCompanies(query, page);
  const params = Object.fromEntries(Object.entries(searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
        {intro && <div className="max-w-3xl text-sm text-muted-foreground">{intro}</div>}
      </div>
      <StartupFilters query={query} fixed={Object.keys(fixed) as (keyof CompanyQuery)[]} />
      <p className="tabular mt-4 mb-3 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">{nf(res.total)}</span> startups
      </p>
      <div className="overflow-hidden rounded-xl border">
        {res.companies.map((c, i) => (
          <Link key={c.id} href={`/startups/company/${c.slug}`} className={`flex items-center gap-4 px-4 py-3 transition-colors hover:bg-subtle ${i ? "border-t" : ""}`}>
            <CompanyLogo name={c.name} src={logoFor(c)} size={40} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium">{c.name}</span>
                {c.batch && <span className="hidden shrink-0 rounded border px-1.5 text-[11px] text-muted-foreground sm:inline">YC {c.batch.replace(/(Winter|Summer|Spring|Fall) (\d{4})/, (_m, s: string, y: string) => `${s[0]}${y.slice(2)}`)}</span>}
              </div>
              <p className="truncate text-sm text-muted-foreground">{c.oneLiner ?? c.industry ?? ""}</p>
            </div>
            <div className="hidden w-40 shrink-0 text-sm text-muted-foreground md:block">
              {c.countryCode && <span className="mr-1">{flag(c.countryCode)}</span>}
              <span className="truncate">{c.hqCity ?? ""}</span>
            </div>
            <div className="hidden w-24 shrink-0 text-right text-sm text-muted-foreground sm:block">{c.teamSize ? `${nf(c.teamSize)} ppl` : ""}</div>
            <div className="w-28 shrink-0 text-right">
              {c.remoteJobs > 0 ? <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-brand">{nf(c.remoteJobs)} remote roles</span> : c.isHiring ? <span className="text-xs text-muted-foreground">Hiring</span> : null}
            </div>
          </Link>
        ))}
        {!res.companies.length && <div className="p-10 text-center text-sm text-muted-foreground">No startups match these filters.</div>}
      </div>
      <Pagination page={res.page} pages={Math.min(res.pages, 300)} basePath={basePath} params={params} />
    </div>
  );
}
