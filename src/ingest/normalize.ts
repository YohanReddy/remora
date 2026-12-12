import { createHash } from "node:crypto";
import { parseLocation, REGION_COUNTRIES } from "@/lib/geo";
import { CATEGORIES } from "@/lib/taxonomy";

/** Adapter output: one posting, source-shaped data mapped onto a common contract. */
export type RawPosting = {
  sourceJobId: string;
  title: string;
  descriptionHtml?: string | null;
  descriptionText?: string | null;
  applyUrl: string;
  locations: string[]; // all location strings the source exposes
  explicitCountries?: string[]; // ISO2 from structured fields
  workplace?: "remote" | "hybrid" | "onsite" | null; // explicit when source provides it
  employmentType?: string | null;
  department?: string | null;
  category?: string | null;
  salary?: { min?: number | null; max?: number | null; currency?: string | null; period?: string | null } | null;
  postedAt?: Date | null;
};

export type NormalizedJob = {
  sourceJobId: string;
  title: string;
  slug: string;
  descriptionHtml: string | null;
  /** Plain text of the description: used during ingestion (search, skills, salary), not stored. */
  descriptionText: string | null;
  contentHash: string;
  applyUrl: string;
  canonicalUrl: string;
  locationRaw: string | null;
  countries: string[];
  remoteType: "remote" | "hybrid" | "onsite";
  remoteScope: "worldwide" | "countries" | "region" | null;
  remoteRegions: string[];
  employmentType: string | null;
  experienceLevel: string | null;
  department: string | null;
  category: string | null;
  skills: string[];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  salaryUsdMin: number | null;
  postedAt: Date | null;
};

/* ─── text helpers ─── */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", "#39": "'" };
export function decodeEntities(s: string) {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+|#39);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Allow-list HTML sanitizer: keeps basic formatting, strips scripts/styles/attributes. */
export function sanitizeHtml(html: string): string {
  const allowed = new Set(["p", "br", "ul", "ol", "li", "strong", "b", "em", "i", "h2", "h3", "h4", "a", "blockquote"]);
  return html
    .replace(/<(script|style|iframe|object|embed|svg|form)[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (m, tag: string, attrs: string) => {
      const t = tag.toLowerCase();
      const map: Record<string, string> = { h1: "h2", h5: "h4", h6: "h4", div: "p", section: "p" };
      const out = map[t] ?? t;
      if (!allowed.has(out)) return out === "p" ? "" : " ";
      const closing = m.startsWith("</");
      if (closing) return `</${out}>`;
      if (out === "a") {
        const href = attrs.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
        return href && /^https?:\/\//i.test(href) ? `<a href="${href.replace(/"/g, "&quot;")}" rel="nofollow noopener" target="_blank">` : "<a>";
      }
      return `<${out}>`;
    })
    .replace(/<p>\s*<\/p>/g, "")
    .replace(/\s{3,}/g, "\n")
    .trim();
}

export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(br|\/p|\/li|\/h[1-6]|\/div)\s*\/?>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n\n")
    .trim();
}

/** Escape plain text and split it into paragraphs. */
export function textToHtml(text: string): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function slugify(s: string, max = 80) {
  return s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, max)
    .replace(/-$/, "");
}

const TRACKING = /^(utm_|gh_src|gh_jid|lever-source|source|ref|src|trk|fbclid|gclid)/i;
export function canonicalizeUrl(u: string): string {
  try {
    const url = new URL(u.trim());
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    for (const k of [...url.searchParams.keys()]) if (TRACKING.test(k)) url.searchParams.delete(k);
    url.searchParams.sort();
    let s = url.toString();
    if (s.endsWith("/") && url.pathname !== "/") s = s.slice(0, -1);
    return s;
  } catch {
    return u.trim();
  }
}

/** Display title: collapse whitespace and drop leading internal codes such as "[ISO]" or "[FNG]" (team or requisition tags). */
export function cleanTitle(t: string) {
  const s = t.replace(/\s+/g, " ").trim();
  const stripped = s.replace(/^(?:\[[A-Z0-9]{2,6}\]\s*[-–:|]?\s*)+/, "");
  return stripped.length >= 3 ? stripped : s;
}

/** A company name as a job board states it, without board-name suffixes: "Backblaze External Website" → "Backblaze", "Bertelsmann-Jobs" → "Bertelsmann". */
export function cleanCompanyName(name: string) {
  const s = name.replace(/\s+/g, " ").trim();
  const stripped = s.replace(/(?:[\s\-–|:]+(?:external|internal|public|global|corporate|company|all))?[\s\-–|:]+(?:careers?(?: site| page| portal)?|jobs?(?: board| site| page)?|website|job openings|hiring)$/i, "").trim();
  return stripped.length >= 2 ? stripped : s;
}

/** Not a role: talent-pool and "send us your CV" postings that companies keep open forever. */
export function isPipelinePosting(title: string) {
  return /\b(talent (network|community|pool|pipeline)|expression of interest|general application|open application|spontaneous application|speculative application|future opportunit(y|ies)|don'?t see (a|the) (role|job|position))\b/i.test(title);
}

export function normalizeTitle(t: string) {
  return t
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\b(sr\.?)\b/g, "senior")
    .replace(/\b(jr\.?)\b/g, "junior")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function fingerprint(companyId: number, title: string, location: string | null) {
  const loc = (location ?? "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
  return createHash("sha1").update(`${companyId}|${normalizeTitle(title)}|${loc}`).digest("hex").slice(0, 20);
}

export function publicId(source: string, sourceJobId: string) {
  return createHash("sha1").update(`${source}:${sourceJobId}`).digest("hex").slice(0, 12);
}

/* ─── classification ─── */

export function classifyLevel(title: string): string | null {
  const t = title.toLowerCase();
  if (/\b(intern|internship|working student|werkstudent|apprentice|trainee)\b/.test(t)) return "intern";
  if (/\b(chief|cto|ceo|cfo|coo|vp|vice president|head of|director|svp|evp)\b/.test(t)) return "executive";
  if (/\b(staff|principal|lead|architect|distinguished|founding|engineering manager|manager, engineering)\b/.test(t)) return "lead";
  if (/\b(senior|sr\.?|iii|iv|l5|l6)\b/.test(t)) return "senior";
  if (/\b(junior|jr\.?|entry[- ]level|graduate|new grad|associate|i\b|l3)\b/.test(t)) return "junior";
  if (/\b(mid|mid-level|intermediate|ii|l4)\b/.test(t)) return "mid";
  // Most titles say nothing about seniority. Leave it unknown rather than call every one of them mid-level;
  // the mid-level filter still includes these.
  return null;
}

export function classifyCategory(title: string, department?: string | null): string | null {
  const hay = `${title} ${department ?? ""}`;
  for (const c of CATEGORIES) if (c.match.test(title)) return c.slug;
  for (const c of CATEGORIES) if (c.match.test(hay)) return c.slug;
  return "other";
}

export function normalizeEmploymentType(s: string | null | undefined, title = ""): string | null {
  const v = `${s ?? ""} ${title}`.toLowerCase().replace(/[^a-z]/g, "");
  if (/intern/.test(v)) return "internship";
  if (/contract|freelance|contractor/.test(v)) return "contract";
  if (/parttime/.test(v)) return "part_time";
  if (/temporary|temp\b|fixedterm/.test(v)) return "temporary";
  if (/fulltime|permanent|regular/.test(v) || !s) return "full_time";
  return "full_time";
}

/** Conservative skill dictionary. Patterns are matched case-insensitively with word boundaries. */
export const SKILLS: [string, RegExp][] = [
  ["javascript", /\bjavascript\b/i], ["typescript", /\btypescript\b/i], ["react", /\breact(\.js|js)?\b(?! native)/i],
  ["react-native", /\breact native\b/i], ["nextjs", /\bnext\.?js\b/i], ["vue", /\bvue(\.js|js)?\b/i], ["angular", /\bangular\b/i],
  ["svelte", /\bsvelte\b/i], ["nodejs", /\bnode(\.js|js)?\b/i], ["deno", /\bdeno\b/i], ["python", /\bpython\b/i],
  ["django", /\bdjango\b/i], ["fastapi", /\bfastapi\b/i], ["flask", /\bflask\b/i], ["ruby", /\bruby\b/i], ["rails", /\b(ruby on )?rails\b/i],
  ["go", /\b(golang|go \(golang\)|go developer|go engineer|in go\b|go,|, go\b)/i], ["rust", /\brust\b/i], ["java", /\bjava\b(?!script)/i],
  ["kotlin", /\bkotlin\b/i], ["scala", /\bscala\b/i], ["swift", /\bswift(ui)?\b/i], ["objective-c", /\bobjective-c\b/i],
  ["csharp", /\bc#|\.net\b|\bdotnet\b/i], ["cpp", /\bc\+\+/i], ["php", /\bphp\b/i], ["laravel", /\blaravel\b/i], ["elixir", /\belixir\b/i],
  ["haskell", /\bhaskell\b/i], ["clojure", /\bclojure\b/i], ["solidity", /\bsolidity\b/i], ["graphql", /\bgraphql\b/i],
  ["postgresql", /\bpostgres(ql)?\b/i], ["mysql", /\bmysql\b/i], ["mongodb", /\bmongo(db)?\b/i], ["redis", /\bredis\b/i],
  ["elasticsearch", /\belastic ?search\b/i], ["kafka", /\bkafka\b/i], ["spark", /\b(apache )?spark\b/i], ["airflow", /\bairflow\b/i],
  ["dbt", /\bdbt\b/i], ["snowflake", /\bsnowflake\b/i], ["bigquery", /\bbigquery\b/i], ["sql", /\bsql\b/i], ["aws", /\baws\b|amazon web services/i],
  ["gcp", /\bgcp\b|google cloud/i], ["azure", /\bazure\b/i], ["kubernetes", /\bkubernetes\b|\bk8s\b/i], ["docker", /\bdocker\b/i],
  ["terraform", /\bterraform\b/i], ["linux", /\blinux\b/i], ["ci-cd", /\bci\/cd\b/i], ["pytorch", /\bpytorch\b/i],
  ["tensorflow", /\btensorflow\b/i], ["llm", /\bllms?\b|large language model/i], ["machine-learning", /\bmachine learning\b|\bml engineer/i],
  ["computer-vision", /\bcomputer vision\b/i], ["nlp", /\bnlp\b|natural language processing/i], ["figma", /\bfigma\b/i],
  ["tailwind", /\btailwind\b/i], ["ios", /\bios\b/i], ["android", /\bandroid\b/i], ["flutter", /\bflutter\b/i],
  ["salesforce", /\bsalesforce\b/i], ["hubspot", /\bhubspot\b/i], ["seo", /\bseo\b/i], ["webflow", /\bwebflow\b/i],
  ["redux", /\bredux\b/i], ["jest", /\bjest\b/i], ["playwright", /\bplaywright\b/i], ["cypress", /\bcypress\b/i],
  ["storybook", /\bstorybook\b/i], ["accessibility", /\baccessibility\b|\bwcag\b|\ba11y\b/i],
];

export function extractSkills(title: string, text: string | null): string[] {
  const hay = `${title}\n${(text ?? "").slice(0, 15000)}`;
  const out: string[] = [];
  for (const [name, re] of SKILLS) if (re.test(hay)) out.push(name);
  // "java" false positive when only javascript mentioned is excluded by the lookahead; drop "sql" if a concrete db already present
  return out.slice(0, 15);
}

/* ─── salary ─── */

// Approximate FX → USD, only for the salary *filter*. Displayed salaries stay in original currency.
const FX: Record<string, number> = { USD: 1, EUR: 1.08, GBP: 1.27, CAD: 0.73, AUD: 0.66, NZD: 0.6, CHF: 1.13, SEK: 0.095, NOK: 0.093, DKK: 0.145, PLN: 0.25, INR: 0.012, SGD: 0.75, JPY: 0.0067, BRL: 0.18, MXN: 0.055, ILS: 0.27, AED: 0.27, ZAR: 0.055 };

export function annualUsd(amount: number | null | undefined, currency: string | null | undefined, period: string | null | undefined): number | null {
  if (!amount || !currency) return null;
  const rate = FX[currency.toUpperCase()];
  if (!rate) return null;
  const mult = period === "hour" ? 2080 : period === "month" ? 12 : period === "week" ? 52 : period === "day" ? 260 : 1;
  const v = Math.round(amount * mult * rate);
  return v >= 5_000 && v <= 2_000_000 ? v : null;
}

export function normalizePeriod(p: string | null | undefined): string | null {
  if (!p) return "year";
  const v = p.toLowerCase();
  if (/hour/.test(v)) return "hour";
  if (/month/.test(v)) return "month";
  if (/week/.test(v)) return "week";
  if (/day|daily/.test(v)) return "day";
  return "year";
}

/** Conservative text salary extraction: only explicit "$120,000 – $150,000" / "$120k-$150k" ranges in USD. */
export function parseSalaryFromText(text: string | null): RawPosting["salary"] {
  if (!text) return null;
  const re = /\$\s?(\d{2,3})(?:,(\d{3})|\s?[kK])\s?(?:-|–|—|to)\s?\$?\s?(\d{2,3})(?:,(\d{3})|\s?[kK])/;
  const m = text.match(re);
  if (!m) return null;
  const lo = m[2] ? Number(`${m[1]}${m[2]}`) : Number(m[1]) * 1000;
  const hi = m[4] ? Number(`${m[3]}${m[4]}`) : Number(m[3]) * 1000;
  if (lo < 20_000 || hi > 1_500_000 || hi < lo) return null;
  return { min: lo, max: hi, currency: "USD", period: "year" };
}

/** Drop empty/duplicate location strings and ones fully contained in a more specific string ("US" vs "Remote, US"). */
export function dedupeLocations(list: (string | null | undefined)[]): string[] {
  const uniq: string[] = [];
  const seen = new Set<string>();
  for (const l of list) {
    const v = (l ?? "").trim();
    const k = v.toLowerCase();
    if (v && !seen.has(k)) {
      seen.add(k);
      uniq.push(v);
    }
  }
  return uniq.filter((v) => !uniq.some((o) => o !== v && o.toLowerCase().includes(v.toLowerCase())));
}

/* ─── main normalize ─── */

export function normalizePosting(p: RawPosting): NormalizedJob {
  const title = cleanTitle(decodeEntities(p.title));
  // Greenhouse returns entity-escaped HTML ("&lt;p&gt;"); decode once before sanitizing.
  const rawHtml = p.descriptionHtml ?? null;
  let html = rawHtml?.trim() ? sanitizeHtml(rawHtml.includes("&lt;") ? decodeEntities(rawHtml) : rawHtml) : null;
  const text = p.descriptionText?.trim() || (html ? htmlToText(html) : null);
  if (!html && text) html = textToHtml(text); // only HTML is stored, so keep text-only descriptions as paragraphs
  const department = p.department?.trim() || null;
  const category = p.category ?? classifyCategory(title, p.department);

  const locs = dedupeLocations(p.locations);
  const locationRaw = locs.join(" · ") || null;
  const parsed = locs.map(parseLocation);
  const titleParse = parseLocation(title);

  const remoteMention = parsed.some((x) => x.remoteMention) || titleParse.remoteMention;
  const hybridMention = parsed.some((x) => x.hybridMention) || titleParse.hybridMention;
  let remoteType: NormalizedJob["remoteType"] = p.workplace ?? (remoteMention ? "remote" : hybridMention ? "hybrid" : "onsite");
  // Sources sometimes say "onsite" while a location is explicitly "Remote"
  if (remoteType === "onsite" && remoteMention) remoteType = "remote";

  const countries = new Set<string>(p.explicitCountries ?? []);
  const regions = new Set<string>();
  let worldwide = false;
  for (const x of [...parsed, titleParse]) {
    x.countries.forEach((c) => countries.add(c));
    x.regions.forEach((r) => regions.add(r));
    worldwide ||= x.worldwide;
  }
  for (const r of regions) for (const c of REGION_COUNTRIES[r] ?? []) countries.add(c);

  let remoteScope: NormalizedJob["remoteScope"] = null;
  if (remoteType === "remote") {
    if (worldwide && countries.size === 0) remoteScope = "worldwide";
    else if (regions.size) remoteScope = "region";
    else if (countries.size) remoteScope = "countries";
  }

  const salary = p.salary?.min || p.salary?.max ? p.salary : parseSalaryFromText(text);
  const period = salary ? normalizePeriod(salary.period) : null;
  const salaryMin = salary?.min ? Math.round(salary.min) : null;
  const salaryMax = salary?.max ? Math.round(salary.max) : null;

  return {
    sourceJobId: String(p.sourceJobId),
    title,
    slug: slugify(title) || "job",
    descriptionHtml: html,
    descriptionText: text,
    contentHash: createHash("sha1").update([title, department, category, html].join("\u0000")).digest("hex").slice(0, 16),
    applyUrl: p.applyUrl.trim(),
    canonicalUrl: canonicalizeUrl(p.applyUrl),
    locationRaw,
    countries: [...countries].sort(),
    remoteType,
    remoteScope,
    remoteRegions: [...regions].sort(),
    employmentType: normalizeEmploymentType(p.employmentType, title),
    experienceLevel: classifyLevel(title),
    department,
    category,
    skills: extractSkills(title, text),
    salaryMin,
    salaryMax,
    salaryCurrency: salary?.currency?.toUpperCase() ?? null,
    salaryPeriod: period,
    salaryUsdMin: annualUsd(salaryMin ?? salaryMax, salary?.currency, period),
    postedAt: p.postedAt && !Number.isNaN(p.postedAt.getTime()) ? p.postedAt : null,
  };
}
