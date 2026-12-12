import { FetchError, getJson, getText, pool } from "../http";
import type { RawPosting } from "../normalize";

export type BoardResult = { companyName: string | null; postings: RawPosting[] };

export type FetchOptions = {
  /** Discovery probe: only enough to confirm the board exists and whose it is (skips per-posting detail requests). */
  probe?: boolean;
  /** Source job ids that already have a stored description. Adapters that fetch descriptions one posting at a time
   *  fetch the missing ones first; a posting returned without a description keeps the stored one (see publishBoard). */
  described?: ReadonlySet<string>;
};

export interface SourceAdapter {
  type: "greenhouse" | "lever" | "ashby" | "workable" | "recruitee" | "smartrecruiters" | "personio";
  /** Fetch every currently-listed posting. Throws FetchError on failure (never returns partial data silently). */
  fetchBoard(token: string, opts?: FetchOptions): Promise<BoardResult>;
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

/* ─────────────── Workable ─────────────── */

type WorkableLocation = { country?: string; countryCode?: string; city?: string; region?: string; hidden?: boolean };
type WorkableJob = {
  title: string;
  shortcode: string;
  employment_type?: string;
  telecommuting?: boolean;
  department?: string;
  url: string;
  application_url?: string;
  published_on?: string;
  created_at?: string;
  country?: string;
  city?: string;
  state?: string;
  locations?: WorkableLocation[];
  description?: string;
};

const place = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(", ");

export const workable: SourceAdapter = {
  type: "workable",
  boardUrl: (t) => `https://apply.workable.com/${t}/`,
  async fetchBoard(token) {
    const data = await getJson<{ name?: string; jobs: WorkableJob[] }>(
      `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(token)}?details=true`,
    );
    if (!Array.isArray(data?.jobs)) throw new FetchError("Workable: unexpected payload", null, false);
    const postings = data.jobs.map((j): RawPosting => {
      const locs = (j.locations ?? []).filter((l) => !l.hidden);
      return {
        sourceJobId: j.shortcode,
        title: j.title,
        descriptionHtml: j.description ?? null,
        applyUrl: j.url,
        locations: locs.length ? locs.map((l) => place(l.city, l.region, l.country)) : [place(j.city, j.state, j.country)].filter(Boolean),
        explicitCountries: locs.map((l) => l.countryCode ?? "").filter((c) => /^[A-Z]{2}$/.test(c)),
        // `telecommuting: false` doesn't mean on-site (hybrid roles say so in the text), so only trust the positive.
        workplace: j.telecommuting ? "remote" : null,
        employmentType: j.employment_type || null,
        department: j.department || null,
        postedAt: j.published_on ? new Date(j.published_on) : j.created_at ? new Date(j.created_at) : null,
      };
    });
    return { companyName: data.name ?? null, postings };
  },
};

/* ─────────────── Recruitee ─────────────── */

type RecruiteeOffer = {
  id: number;
  slug: string;
  title: string;
  status?: string;
  description?: string;
  requirements?: string;
  careers_url: string;
  company_name?: string;
  location?: string;
  city?: string;
  country?: string;
  country_code?: string;
  locations?: { city?: string; state?: string; country?: string; country_code?: string }[];
  remote?: boolean;
  hybrid?: boolean;
  on_site?: boolean;
  department?: string | null;
  employment_type_code?: string;
  salary?: { min?: string | number | null; max?: string | number | null; currency?: string | null; period?: string | null } | null;
  published_at?: string;
  created_at?: string;
};

const num = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
/** Recruitee dates look like "2026-11-10 07:45:05 UTC". */
const recruiteeDate = (s?: string) => (s ? new Date(s.replace(" UTC", "Z").replace(" ", "T")) : null);

export const recruitee: SourceAdapter = {
  type: "recruitee",
  boardUrl: (t) => `https://${t}.recruitee.com/`,
  async fetchBoard(token) {
    const data = await getJson<{ offers: RecruiteeOffer[] }>(`https://${encodeURIComponent(token)}.recruitee.com/api/offers/`);
    if (!Array.isArray(data?.offers)) throw new FetchError("Recruitee: unexpected payload", null, false);
    const postings = data.offers
      .filter((o) => !o.status || o.status === "published")
      .map((o): RawPosting => {
        const locs = o.locations ?? [];
        const sal = o.salary;
        return {
          sourceJobId: String(o.id),
          title: o.title,
          descriptionHtml: `${o.description ?? ""}${o.requirements ? `<h3>Requirements</h3>${o.requirements}` : ""}` || null,
          applyUrl: o.careers_url,
          locations: [o.location ?? "", ...locs.map((l) => place(l.city, l.state, l.country))].filter(Boolean),
          explicitCountries: [o.country_code, ...locs.map((l) => l.country_code)].filter((c): c is string => !!c && /^[A-Z]{2}$/.test(c)),
          workplace: o.remote ? "remote" : o.hybrid ? "hybrid" : o.on_site ? "onsite" : null,
          employmentType: o.employment_type_code?.replace(/_/g, " ") ?? null,
          department: o.department || null,
          salary: sal && (num(sal.min) || num(sal.max)) ? { min: num(sal.min), max: num(sal.max), currency: sal.currency, period: sal.period } : null,
          postedAt: recruiteeDate(o.published_at) ?? recruiteeDate(o.created_at),
        };
      });
    return { companyName: data.offers[0]?.company_name ?? null, postings };
  },
};

/* ─────────────── SmartRecruiters ─────────────── */

type SrPosting = {
  id: string;
  name: string;
  company?: { identifier?: string; name?: string };
  releasedDate?: string;
  location?: { city?: string; region?: string; country?: string; remote?: boolean; hybrid?: boolean; fullLocation?: string };
  department?: { label?: string };
  typeOfEmployment?: { label?: string };
};
type SrDetail = SrPosting & {
  postingUrl?: string;
  jobAd?: { sections?: Record<string, { title?: string; text?: string } | undefined> };
};

/** SmartRecruiters caps page size at 100. */
const SR_PAGE = 100;
/** Bound the per-posting detail requests one board refresh may make. */
const SR_MAX_DETAILS = 300;

export const smartrecruiters: SourceAdapter = {
  type: "smartrecruiters",
  boardUrl: (t) => `https://jobs.smartrecruiters.com/${t}`,
  async fetchBoard(token, opts) {
    const base = `https://api.smartrecruiters.com/v1/companies/${encodeURIComponent(token)}/postings`;
    const list: SrPosting[] = [];
    for (let offset = 0; ; offset += SR_PAGE) {
      const page = await getJson<{ totalFound: number; content: SrPosting[] }>(`${base}?limit=${SR_PAGE}&offset=${offset}`);
      if (!Array.isArray(page?.content)) throw new FetchError("SmartRecruiters: unexpected payload", null, false);
      list.push(...page.content);
      // An unknown company answers 200 with an empty list, so the probe can stop at page one.
      if (opts?.probe || page.content.length < SR_PAGE || list.length >= page.totalFound) break;
    }
    // The list has no description. Fetch details only for postings that can be published:
    // on-site roles are dropped at publish time unless INGEST_INCLUDE_ONSITE is set.
    const includeOnsite = process.env.INGEST_INCLUDE_ONSITE === "true";
    // Postings with no stored description come first, so a large board fills in over successive refreshes
    // instead of re-fetching the same first SR_MAX_DETAILS every time.
    const publishable = opts?.probe ? [] : list.filter((p) => includeOnsite || p.location?.remote || p.location?.hybrid);
    const known = opts?.described;
    const wanted = known ? [...publishable.filter((p) => !known.has(p.id)), ...publishable.filter((p) => known.has(p.id))].slice(0, SR_MAX_DETAILS) : publishable.slice(0, SR_MAX_DETAILS);
    const details = new Map<string, SrDetail>();
    let rateLimited: FetchError | null = null;
    await pool(wanted, 4, async (p) => {
      // A missing posting costs it its description, never the posting itself. Being rate-limited fails the
      // whole board instead: publishing half-described postings would blank descriptions already stored.
      const d = await getJson<SrDetail>(`${base}/${encodeURIComponent(p.id)}`, { retries: 1 }).catch((e) => {
        if (e instanceof FetchError && e.status === 429) rateLimited ??= e;
        return null;
      });
      if (d) details.set(p.id, d);
    });
    if (rateLimited) throw rateLimited;
    const postings = list.map((p): RawPosting => {
      const d = details.get(p.id);
      const sections = Object.values(d?.jobAd?.sections ?? {}).filter((x) => x?.text?.trim());
      const loc = p.location;
      const country = loc?.country?.toUpperCase();
      return {
        sourceJobId: p.id,
        title: p.name,
        descriptionHtml: sections.length ? sections.map((x) => `${x!.title ? `<h3>${x!.title}</h3>` : ""}${x!.text}`).join("") : null,
        applyUrl: d?.postingUrl ?? `https://jobs.smartrecruiters.com/${token}/${p.id}`,
        locations: [loc?.fullLocation ?? place(loc?.city, loc?.region)].filter(Boolean),
        explicitCountries: country && /^[A-Z]{2}$/.test(country) ? [country] : [],
        workplace: loc?.remote ? "remote" : loc?.hybrid ? "hybrid" : null,
        employmentType: p.typeOfEmployment?.label ?? null,
        department: p.department?.label ?? null,
        postedAt: p.releasedDate ? new Date(p.releasedDate) : null,
      };
    });
    return { companyName: list[0]?.company?.name ?? null, postings };
  },
};

/* ─────────────── Personio ─────────────── */

/** Text of the first <tag> in `xml`, CDATA unwrapped and entities decoded. */
function xmlTag(xml: string, tag: string): string | null {
  const m = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? xmlText(m[1]) : null;
}
function xmlAll(xml: string, tag: string): string[] {
  return [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map((m) => m[1]);
}
function xmlText(raw: string): string {
  const cdata = raw.match(/<!\[CDATA\[([\s\S]*?)\]\]>/);
  if (cdata) return cdata[1].trim();
  return raw
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

export function parsePersonioXml(xml: string): { companyName: string | null; postings: RawPosting[] } {
  if (!/<workzag-jobs[\s>]/.test(xml)) throw new FetchError("Personio: unexpected payload", null, false);
  let companyName: string | null = null;
  const postings = xmlAll(xml, "position").map((pos): RawPosting => {
    companyName ??= xmlTag(pos, "subcompany");
    const descs = xmlAll(pos, "jobDescription").map((d) => ({ name: xmlTag(d, "name"), value: xmlTag(d, "value") }));
    const offices = [xmlTag(pos, "office"), ...xmlAll(xmlTag(pos, "additionalOffices") ?? "", "office").map(xmlText)].filter((o): o is string => !!o);
    const sal = xmlTag(pos, "salaryInformation") !== null ? pos.match(/<salaryInformation>([\s\S]*?)<\/salaryInformation>/)![1] : null;
    const id = xmlTag(pos, "id") ?? "";
    return {
      sourceJobId: id,
      title: xmlTag(pos, "name") ?? "",
      descriptionHtml: descs.filter((d) => d.value).map((d) => `${d.name ? `<h3>${d.name}</h3>` : ""}${d.value}`).join("") || null,
      applyUrl: xmlTag(pos, "applyUrl") ?? "",
      locations: offices,
      // Personio has no workplace field; "Remote" offices and the text are read by normalization.
      workplace: null,
      employmentType: xmlTag(pos, "schedule") ?? xmlTag(pos, "employmentType"),
      department: xmlTag(pos, "department"),
      salary: sal
        ? { min: num(xmlTag(sal, "min")), max: num(xmlTag(sal, "max")), currency: xmlTag(sal, "currencyCode"), period: xmlTag(sal, "type")?.replace(/ly$/, "") ?? null }
        : null,
      postedAt: xmlTag(pos, "createdAt") ? new Date(xmlTag(pos, "createdAt")!) : null,
    };
  });
  return { companyName, postings };
}

export const personio: SourceAdapter = {
  type: "personio",
  boardUrl: (t) => `https://${t}.jobs.personio.de/`,
  async fetchBoard(token) {
    // No ?language= filter: it drops descriptions of postings written only in another language.
    const path = "/xml";
    let xml: string;
    try {
      xml = await getText(`https://${encodeURIComponent(token)}.jobs.personio.de${path}`);
    } catch (e) {
      // Newer accounts live on jobs.personio.com
      if (e instanceof FetchError && e.status === 404) xml = await getText(`https://${encodeURIComponent(token)}.jobs.personio.com${path}`);
      else throw e;
    }
    return parsePersonioXml(xml);
  },
};

export const ADAPTERS = { greenhouse, lever, ashby, workable, recruitee, smartrecruiters, personio } as const;
export type SourceType = keyof typeof ADAPTERS;
