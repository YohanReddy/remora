import { FetchError, getJson } from "../http";
import type { RawPosting } from "../normalize";

export type BoardResult = { companyName: string | null; postings: RawPosting[] };

export interface SourceAdapter {
  type: "greenhouse" | "lever" | "ashby";
  /** Fetch every currently-listed posting. Throws FetchError on failure (never returns partial data silently). */
  fetchBoard(token: string): Promise<BoardResult>;
  /** Public board URL for attribution / careers link. */
  boardUrl(token: string): string;
}

/* ─────────────── Greenhouse ─────────────── */

type GhJob = {
  id: number;
  title: string;
  absolute_url: string;
  updated_at?: string;
  first_published?: string;
  content?: string;
  company_name?: string;
  location?: { name?: string };
  offices?: { name?: string; location?: string | null }[];
  departments?: { name: string }[];
  metadata?: { name: string; value: unknown }[] | null;
  pay_input_ranges?: { min_cents: number; max_cents: number; currency_type: string; title?: string }[];
};

export const greenhouse: SourceAdapter = {
  type: "greenhouse",
  boardUrl: (t) => `https://job-boards.greenhouse.io/${t}`,
  async fetchBoard(token) {
    const data = await getJson<{ jobs: GhJob[] }>(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(token)}/jobs?content=true&pay_transparency=true`,
    );
    if (!Array.isArray(data?.jobs)) throw new FetchError("Greenhouse: unexpected payload", null, false);
    const postings = data.jobs.map((j): RawPosting => {
      const pay = j.pay_input_ranges?.[0];
      const workplaceMeta = j.metadata?.find((m) => /workplace|remote|location type/i.test(m.name))?.value;
      const wp = typeof workplaceMeta === "string" ? workplaceMeta.toLowerCase() : "";
      return {
        sourceJobId: String(j.id),
        title: j.title,
        descriptionHtml: j.content ?? null,
        applyUrl: j.absolute_url,
        locations: [j.location?.name ?? "", ...(j.offices ?? []).map((o) => o.location || o.name || "")].filter(Boolean),
        workplace: /remote/.test(wp) ? "remote" : /hybrid/.test(wp) ? "hybrid" : /on.?site|office/.test(wp) ? "onsite" : null,
        department: j.departments?.[0]?.name ?? null,
        salary: pay ? { min: pay.min_cents / 100, max: pay.max_cents / 100, currency: pay.currency_type, period: /hour/i.test(pay.title ?? "") ? "hour" : "year" } : null,
        postedAt: j.first_published ? new Date(j.first_published) : j.updated_at ? new Date(j.updated_at) : null,
      };
    });
    return { companyName: data.jobs[0]?.company_name ?? null, postings };
  },
};

/* ─────────────── Lever ─────────────── */

type LeverJob = {
  id: string;
  text: string;
  hostedUrl: string;
  applyUrl?: string;
  createdAt?: number;
  country?: string | null;
  workplaceType?: string;
  description?: string;
  descriptionPlain?: string;
  lists?: { text: string; content: string }[];
  additional?: string;
  categories?: { commitment?: string; department?: string; location?: string; team?: string; allLocations?: string[] };
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
};

async function leverFetch(token: string): Promise<LeverJob[]> {
  try {
    return await getJson<LeverJob[]>(`https://api.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`);
  } catch (e) {
    // Lever hosts EU customers on a separate instance
    if (e instanceof FetchError && e.status === 404) return getJson<LeverJob[]>(`https://api.eu.lever.co/v0/postings/${encodeURIComponent(token)}?mode=json`);
    throw e;
  }
}

export const lever: SourceAdapter = {
  type: "lever",
  boardUrl: (t) => `https://jobs.lever.co/${t}`,
  async fetchBoard(token) {
    const data = await leverFetch(token);
    if (!Array.isArray(data)) throw new FetchError("Lever: unexpected payload", null, false);
    const postings = data.map((j): RawPosting => {
      const listsHtml = (j.lists ?? []).map((l) => `<h3>${l.text}</h3><ul>${l.content}</ul>`).join("");
      const wp = (j.workplaceType ?? "").toLowerCase();
      return {
        sourceJobId: j.id,
        title: j.text,
        descriptionHtml: `${j.description ?? ""}${listsHtml}${j.additional ?? ""}`,
        applyUrl: j.hostedUrl,
        locations: j.categories?.allLocations?.length ? j.categories.allLocations : [j.categories?.location ?? ""],
        explicitCountries: j.country && /^[A-Z]{2}$/.test(j.country) ? [j.country] : [],
        workplace: wp === "remote" ? "remote" : wp === "hybrid" ? "hybrid" : wp === "onsite" || wp === "on-site" ? "onsite" : null,
        employmentType: j.categories?.commitment ?? null,
        department: j.categories?.department || j.categories?.team || null,
        salary: j.salaryRange
          ? { min: j.salaryRange.min, max: j.salaryRange.max, currency: j.salaryRange.currency, period: j.salaryRange.interval?.replace(/^per-/, "").replace(/-salary$/, "") }
          : null,
        postedAt: j.createdAt ? new Date(j.createdAt) : null,
      };
    });
    return { companyName: null, postings };
  },
};

/* ─────────────── Ashby ─────────────── */

type AshbyAddress = { postalAddress?: { addressCountry?: string; addressLocality?: string; addressRegion?: string } };
type AshbyJob = {
  id: string;
  title: string;
  department?: string;
  team?: string;
  employmentType?: string;
  location?: string;
  secondaryLocations?: { location?: string; address?: AshbyAddress }[];
  publishedAt?: string;
  isListed?: boolean;
  isRemote?: boolean;
  workplaceType?: string;
  address?: AshbyAddress;
  jobUrl: string;
  applyUrl?: string;
  descriptionHtml?: string;
  descriptionPlain?: string;
  compensation?: { summaryComponents?: { compensationType: string; interval?: string; currencyCode?: string | null; minValue?: number | null; maxValue?: number | null }[] };
};

export const ashby: SourceAdapter = {
  type: "ashby",
  boardUrl: (t) => `https://jobs.ashbyhq.com/${t}`,
  async fetchBoard(token) {
    const data = await getJson<{ jobs: AshbyJob[] }>(`https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(token)}?includeCompensation=true`);
    if (!Array.isArray(data?.jobs)) throw new FetchError("Ashby: unexpected payload", null, false);
    const postings = data.jobs
      .filter((j) => j.isListed !== false)
      .map((j): RawPosting => {
        const sal = j.compensation?.summaryComponents?.find((c) => c.compensationType === "Salary");
        const wp = (j.workplaceType ?? "").toLowerCase();
        const addrs = [j.address, ...(j.secondaryLocations ?? []).map((s) => s.address)];
        return {
          sourceJobId: j.id,
          title: j.title,
          descriptionHtml: j.descriptionHtml ?? null,
          descriptionText: j.descriptionPlain ?? null,
          applyUrl: j.jobUrl,
          locations: [
            j.location ?? "",
            ...(j.secondaryLocations ?? []).map((s) => s.location ?? ""),
            ...addrs.map((a) => a?.postalAddress?.addressCountry ?? ""),
          ].filter(Boolean),
          workplace: wp === "remote" ? "remote" : wp === "hybrid" ? "hybrid" : wp === "onsite" ? "onsite" : j.isRemote ? "remote" : null,
          employmentType: j.employmentType ?? null,
          department: j.department || j.team || null,
          salary: sal
            ? { min: sal.minValue, max: sal.maxValue, currency: sal.currencyCode, period: sal.interval?.replace(/^1\s*/, "").toLowerCase() }
            : null,
          postedAt: j.publishedAt ? new Date(j.publishedAt) : null,
        };
      });
    return { companyName: null, postings };
  },
};

export const ADAPTERS = { greenhouse, lever, ashby } as const;
export type SourceType = keyof typeof ADAPTERS;
