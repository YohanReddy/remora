import { generateText, Output } from "ai";
import { sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { classifyCategory, classifyLevel } from "@/ingest/normalize";
import { countryName, parseLocation } from "./geo";
import { CHECK_WEIGHTS, type ResumeAnalysis } from "./resume";
import { CATEGORIES, LEVELS } from "./taxonomy";

/**
 * "What's your resume worth?": who the resume says you are, priced against the pay that live
 * postings on Remora advertise for that field and level. Where you land inside that band follows
 * the resume score, so each fix has a dollar value.
 */

export type WorthProfile = { headline: string; category: string; level: string; years: number | null; country: string | null };
export type PayBand = { p25: number; p50: number; p75: number; p90: number; n: number; scope: string };
export type WorthFix = { id: string; label: string; detail: string; upliftUsd: number };
export type Valuation = {
  profile: WorthProfile;
  score: number;
  valueUsd: number;
  ceilingUsd: number;
  band: PayBand;
  fixes: WorthFix[];
  skills: string[];
  matches: { count: number; href: string };
};

const ROLE_WORD = /\b(engineer|developer|programmer|manager|designer|scientist|analyst|lead|director|head|founder|co-?founder|consultant|specialist|architect|marketer|writer|recruiter|executive|officer|president|vp|administrator|strategist|researcher|accountant|counsel|editor|associate|coordinator|representative|owner|partner)\b/i;
const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec";
const RANGE = new RegExp(`(?:\\b(${MONTHS})[a-z]*\\.?\\s+|\\b(\\d{1,2})\\/)?((?:19|20)\\d{2})\\s*(?:-|–|—|to|until)\\s*(?:(?:\\b(${MONTHS})[a-z]*\\.?\\s+|\\b(\\d{1,2})\\/)?((?:19|20)\\d{2})|(present|current|now|today|ongoing))`, "gi");
const MONTH_INDEX = (m?: string) => (m ? MONTHS.split("|").findIndex((x) => m.toLowerCase().startsWith(x.slice(0, 3))) : -1);

/** Years of work from date ranges ("Jan 2019 – Present", "2016 - 2020"), overlaps merged. */
export function yearsOfExperience(text: string, now = new Date()): number | null {
  const spans: [number, number][] = [];
  const nowM = now.getFullYear() * 12 + now.getMonth();
  for (const m of text.matchAll(RANGE)) {
    const sm = m[2] ? Number(m[2]) - 1 : Math.max(0, MONTH_INDEX(m[1]));
    const start = Number(m[3]) * 12 + sm;
    const end = m[7] ? nowM : Number(m[6]) * 12 + (m[5] ? Number(m[5]) - 1 : MONTH_INDEX(m[4]) >= 0 ? MONTH_INDEX(m[4]) : 11);
    if (end > start && end <= nowM + 1 && start > nowM - 50 * 12) spans.push([start, Math.min(end, nowM)]);
  }
  if (!spans.length) return null;
  spans.sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [cs, ce] = spans[0];
  for (const [s, e] of spans.slice(1)) {
    if (s <= ce) ce = Math.max(ce, e);
    else {
      total += ce - cs;
      [cs, ce] = [s, e];
    }
  }
  total += ce - cs;
  return Math.min(45, Math.round(total / 12));
}

const HEADING = /^\s*(summary|profile|about|objective|experience|work experience|professional experience|employment|work history|education|academic|skills|technical skills|projects|certifications?|awards|publications|languages|interests|volunteer(ing)?)\b[^\n]{0,30}$/i;

/** Degree dates aren't work: drop the Education section before counting years. */
export function withoutEducation(text: string) {
  const out: string[] = [];
  let skip = false;
  for (const line of text.split("\n")) {
    if (HEADING.test(line)) skip = /^\s*(education|academic)/i.test(line);
    if (!skip) out.push(line);
  }
  return out.join("\n");
}

/** The most recent title near the top of the resume, which is what recruiters price. */
function findHeadline(lines: string[]) {
  const isTitle = (l: string) => l.length >= 4 && l.length <= 80 && ROLE_WORD.test(l) && !/@|https?:|www\.|\d{4,}/.test(l.replace(/(19|20)\d{2}/g, ""));
  const top = lines.slice(0, 8).find(isTitle);
  if (top) return top;
  const exp = lines.findIndex((l) => /^(work |professional )?(experience|employment)/i.test(l));
  return lines.slice(exp >= 0 ? exp + 1 : 0, (exp >= 0 ? exp : 0) + 12).find(isTitle) ?? null;
}

const cleanTitle = (s: string) =>
  s
    .split(/\s+(?:at|@)\s+|\s*[|,·•]\s*|\s+[-–—]\s+/)[0]
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}.*$/i, "")
    .trim()
    .slice(0, 60);

export function inferProfile(text: string, fallbackCountry: string | null): WorthProfile {
  const lines = text.split(/\n/).map((l) => l.replace(/^[•\-–▪●*◦]\s*/, "").trim()).filter(Boolean);
  const raw = findHeadline(lines);
  const headline = raw ? cleanTitle(raw) || "Professional" : "Professional";
  const years = yearsOfExperience(withoutEducation(text));
  let category = classifyCategory(headline) ?? "other";
  if (category === "other") category = CATEGORIES.find((c) => c.match.test(text.slice(0, 3000)))?.slug ?? "other";
  let level = classifyLevel(headline) ?? "mid";
  // Titles without a level word say little; years on the resume say more.
  if (level === "mid" && years != null) level = years < 2 ? "junior" : years < 5 ? "mid" : years < 9 ? "senior" : "lead";
  const country = parseLocation(lines.slice(0, 6).join(" · ")).countries[0] ?? fallbackCountry;
  return { headline, category, level, years, country };
}

const aiProfile = z.object({
  headline: z.string().describe("Most recent job title, as written, without the company"),
  category: z.enum(["other", ...CATEGORIES.map((c) => c.slug)] as [string, ...string[]]),
  level: z.enum(LEVELS.map((l) => l.slug) as [string, ...string[]]).describe("Seniority of the most recent role"),
  years: z.number().int().min(0).max(50).nullable().describe("Total years of professional work, not counting education"),
  country: z.string().length(2).nullable().describe("ISO 3166-1 alpha-2 country the person is based in, if stated"),
});

/** A model reads the resume when one is configured; the heuristics fill in when it can't. */
export async function readProfile(text: string, fallbackCountry: string | null): Promise<WorthProfile> {
  const guess = inferProfile(text, fallbackCountry);
  if (!process.env.AI_GATEWAY_API_KEY) return guess;
  try {
    const { output } = await generateText({
      model: process.env.RESUME_AI_MODEL || "anthropic/claude-haiku-5.5",
      output: Output.object({ schema: aiProfile }),
      maxOutputTokens: 200,
      temperature: 0,
      system: "Extract facts from a resume. Never guess a country that is not stated.",
      prompt: `Resume (truncated):\n"""${text.slice(0, 8000)}"""`,
    });
    return {
      headline: output.headline.trim().slice(0, 60) || guess.headline,
      category: output.category,
      level: output.level,
      years: output.years ?? guess.years,
      country: output.country?.toUpperCase() ?? guess.country,
    };
  } catch (e) {
    console.error("[resume-worth ai]", (e as Error).message);
    return guess;
  }
}

// Annual USD pay for a posting: the midpoint of its range when it has one, its floor otherwise.
const PAY = sql`(salary_usd_min * case when salary_max > salary_min and salary_min > 0 then (salary_min + salary_max) / (2.0 * salary_min) else 1 end)`;
const PRICED = sql`status = 'active' and salary_usd_min between 15000 and 1500000`;

async function quantiles(where: SQL) {
  const [r] = await db.execute<{ n: number; p25: number; p50: number; p75: number; p90: number }>(sql`
    select count(*)::int n,
      percentile_cont(0.25) within group (order by ${PAY})::int p25,
      percentile_cont(0.5) within group (order by ${PAY})::int p50,
      percentile_cont(0.75) within group (order by ${PAY})::int p75,
      percentile_cont(0.9) within group (order by ${PAY})::int p90
    from jobs where ${PRICED} and ${where}`);
  return r;
}

const MIN_SAMPLE = 20;

/** Pay band for a field, level and country, widening until there are enough priced postings to trust. */
export async function priceBand(p: WorthProfile): Promise<PayBand> {
  const cat = p.category !== "other" ? sql`category = ${p.category}` : sql`true`;
  const lvl = p.level === "mid" ? sql`(experience_level = 'mid' or experience_level is null)` : sql`experience_level = ${p.level}`;
  const here = p.country ? sql`${p.country} = any(countries)` : null;
  const levelName = LEVELS.find((l) => l.slug === p.level)?.name ?? "";
  const catName = CATEGORIES.find((c) => c.slug === p.category)?.name;
  const label = [levelName, catName].filter(Boolean).join(" ");

  if (here) {
    const local = await quantiles(sql`${cat} and ${lvl} and ${here}`);
    if (local.n >= MIN_SAMPLE) return { ...local, scope: `${label} remote roles open to people in ${countryName(p.country)}, in USD` };
  }
  // Wider pools, shifted by how the country's pay compares with the whole board.
  let factor = 1;
  if (here) {
    const [c, all] = await Promise.all([quantiles(here), quantiles(sql`true`)]);
    if (c.n >= 25 && all.p50) factor = Math.min(1.15, Math.max(0.3, c.p50 / all.p50));
  }
  const pools: [SQL, string][] = [
    [sql`${cat} and ${lvl}`, `${label} roles`],
    [lvl, `${levelName} roles`],
    [sql`true`, "roles"],
  ];
  for (const [where, scope] of pools) {
    const b = await quantiles(where);
    if (b.n >= MIN_SAMPLE || where === pools[pools.length - 1][0]) {
      const k = (v: number) => Math.round((v ?? 0) * factor);
      // Remote roles pay close to global rates, and few postings are priced for one country alone, so this is
      // what remote employers pay, not the local market. Say so rather than imply a local adjustment.
      const where = p.country ? `. These are remote rates in USD; few roles open to ${countryName(p.country)} list pay, and local salaries are usually lower` : "";
      return { n: b.n, p25: k(b.p25), p50: k(b.p50), p75: k(b.p75), p90: k(b.p90), scope: `${scope.replace(/ roles$/, " remote roles")}${where}` };
    }
  }
  throw new Error("unreachable");
}

/** Score to price: a weak resume sits at the band's 25th percentile, a near-perfect one at its 90th. */
export function valueAt(score: number, b: PayBand) {
  const t = Math.min(1, Math.max(0, (score - 35) / 60));
  const pts: [number, number][] = [[0, b.p25], [0.4, b.p50], [0.75, b.p75], [1, b.p90]];
  let v = b.p90;
  for (let i = 1; i < pts.length; i++) {
    const [t0, v0] = pts[i - 1];
    const [t1, v1] = pts[i];
    if (t <= t1) {
      v = v0 + ((t - t0) / (t1 - t0)) * (v1 - v0);
      break;
    }
  }
  return Math.round(v / 1000) * 1000;
}

/** Each failing check, priced as the score it would win back. */
export function pricedFixes(a: ResumeAnalysis, b: PayBand): WorthFix[] {
  const total = Object.values(CHECK_WEIGHTS).reduce((x, y) => x + y, 0);
  const now = valueAt(a.score, b);
  return a.checks
    .filter((c) => c.status !== "pass")
    .map((c) => {
      const gain = ((CHECK_WEIGHTS[c.id] ?? 0) * (c.status === "warn" ? 0.5 : 1) * 100) / total;
      return { id: c.id, label: c.label, detail: c.detail, upliftUsd: valueAt(a.score + gain, b) - now };
    })
    .filter((f) => f.upliftUsd >= 1000)
    .sort((x, y) => y.upliftUsd - x.upliftUsd)
    .slice(0, 5);
}

export async function matchingRoles(p: WorthProfile, valueUsd: number) {
  const floor = Math.round((valueUsd * 0.9) / 10_000) * 10_000;
  const cat = p.category !== "other" ? sql`category = ${p.category}` : sql`true`;
  const [r] = await db.execute<{ n: number }>(sql`select count(*)::int n from jobs where status = 'active' and ${cat} and salary_usd_min >= ${floor}`);
  const sp = new URLSearchParams({ minSalary: String(floor) });
  if (p.category !== "other") sp.set("category", p.category);
  return { count: r?.n ?? 0, href: `/jobs?${sp}` };
}

/** "Jane Doe" → "Jane D." for the public board. */
export function boardName(name: string | null | undefined) {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Anonymous";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
}

export const usdK = (n: number) => `$${Math.round(n / 1000).toLocaleString("en-US")}K`;
