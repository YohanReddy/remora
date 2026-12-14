/**
 * Founder import: finds founders in public pages and queues them for admin review (founder_candidates).
 * Nothing found here reaches members until an admin approves it in /admin/founders.
 *
 * Sources, in order:
 *  1. The company's YC page (ycombinator.com/companies/<slug>), which lists founders with title, LinkedIn and X.
 *  2. The company's own site: JSON-LD `founder` data, then team cards ("Jane Doe" next to "Co-founder & CEO")
 *     on the home, about and team pages. robots.txt is respected.
 *
 * Emails are never guessed. One is kept only when the page itself publishes an address at the company's domain
 * that clearly belongs to that founder (jane@, jane.doe@, jdoe@).
 */
import { and, asc, desc, eq, gt, inArray, isNotNull, isNull, lt, or } from "drizzle-orm";
import { db, t } from "@/db";
import { FetchError, getHtml, getText, pool } from "./http";

export type FounderCandidate = {
  name: string;
  title: string | null;
  linkedinUrl: string | null;
  twitterUrl: string | null;
  email: string | null;
  source: "yc" | "website";
  sourceUrl: string;
  evidence: string;
};

/* ─────────────── HTML helpers ─────────────── */

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Visible text of a page as short blocks, one per element boundary. */
export function textBlocks(html: string): string[] {
  return decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, "\n")
      .replace(/<!--[\s\S]*?-->/g, "\n")
      .replace(/<[^>]+>/g, "\n"),
  )
    .split("\n")
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

const clean = (s: unknown) => (typeof s === "string" && s.trim() ? s.trim() : null);

function cleanUrl(u: unknown, host: RegExp): string | null {
  const s = clean(u);
  if (!s) return null;
  try {
    const url = new URL(s.startsWith("http") ? s : `https://${s}`);
    return host.test(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}
const linkedin = (u: unknown) => {
  const s = cleanUrl(u, /(^|\.)linkedin\.com$/i);
  return s && /linkedin\.com\/in\//i.test(s) ? s : null;
};
const twitter = (u: unknown) => cleanUrl(u, /(^|\.)(twitter|x)\.com$/i);

/* ─────────────── Names ─────────────── */

const NOT_NAME = new Set(
  "about team our the meet leadership founder founders cofounder co-founder ceo cto coo cpo cfo chief officer executive president director head of and company inc llc ltd careers contact us join story mission board advisors investors read more view profile linkedin twitter partner manager engineer engineering product design sales marketing operations vp".split(" "),
);

/** "Jane Doe", "Jean-Luc O'Neil", "Ana María López": 2–4 capitalised words, none of them a role word. */
export function looksLikeName(s: string): boolean {
  const v = s.trim();
  if (v.length < 4 || v.length > 50 || /[\d@:/|,()]/.test(v) || /['’]s\b/i.test(v)) return false;
  const words = v.split(/\s+/);
  if (words.length < 2 || words.length > 4) return false;
  return words.every((w) => /^\p{Lu}[\p{L}'’.-]*$/u.test(w) && !NOT_NAME.has(w.toLowerCase().replace(/[.'’]/g, "")));
}

export const nameKey = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z]+/g, " ").trim();

const ROLE_WORDS = new Set(
  "founder founders cofounder co founding and chief executive technology technical product operating operations financial growth revenue officer ceo cto coo cpo cfo cgo cro president chairman chairwoman chair board member managing director".split(" "),
);

/**
 * True when a title describes a founder of this company: only role words, plus optionally the company's own name.
 * "Co-founder & CEO" and "Founder, Acme" pass; "Partner at Uncork and Co-founder of Huddle" and "Founder & CEO, STLabs" don't,
 * since team pages also quote investors and customers who founded something else.
 */
export function isOwnFounderTitle(title: string, companyName?: string): boolean {
  if (!FOUNDER_RE.test(title)) return false;
  let rest = title.toLowerCase();
  if (companyName) for (const w of nameKey(companyName).split(" ")) if (w) rest = rest.replace(new RegExp(`\\b${w}\\b`, "g"), " ");
  return rest
    .replace(/[&/,·|–—()+.-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => ROLE_WORDS.has(w));
}

const FOUNDER_RE = /\b(co-?\s?founder|founder|founding (ceo|partner))\b/i;

/* ─────────────── YC ─────────────── */

type YcFounder = { full_name?: string; title?: string; linkedin_url?: string; twitter_url?: string; is_active?: boolean };

/** Founders from a YC company page's Inertia `data-page` payload. */
export function parseYcPage(html: string, url: string): FounderCandidate[] {
  const m = html.match(/data-page="([^"]+)"/);
  if (!m) return [];
  let page: { props?: { company?: { founders?: YcFounder[] } } };
  try {
    page = JSON.parse(decodeEntities(m[1]));
  } catch {
    return [];
  }
  return (page.props?.company?.founders ?? []).flatMap((f) => {
    const name = clean(f.full_name);
    if (!name || f.is_active === false) return [];
    const title = clean(f.title);
    return [{ name, title, linkedinUrl: linkedin(f.linkedin_url), twitterUrl: twitter(f.twitter_url), email: null, source: "yc" as const, sourceUrl: url, evidence: `YC company page lists ${name}${title ? ` as ${title}` : " as a founder"}` }];
  });
}

export function ycUrlFor(c: { slug: string; sourceRef: string | null; batch: string | null; source: string }): string | null {
  if (c.sourceRef && /^https:\/\/www\.ycombinator\.com\/companies\/[\w-]+$/.test(c.sourceRef)) return c.sourceRef;
  if (c.source === "yc" || c.batch) return `https://www.ycombinator.com/companies/${c.slug}`;
  return null;
}

/* ─────────────── Company website ─────────────── */

type LdNode = Record<string, unknown>;

function* walk(node: unknown): Generator<LdNode> {
  if (Array.isArray(node)) for (const n of node) yield* walk(n);
  else if (node && typeof node === "object") {
    yield node as LdNode;
    for (const v of Object.values(node)) if (v && typeof v === "object") yield* walk(v);
  }
}

/** Founders declared in JSON-LD: Organization.founder, or a Person whose jobTitle says founder. */
export function parseJsonLdFounders(html: string): { name: string; title: string | null; linkedinUrl: string | null; twitterUrl: string | null }[] {
  const out = new Map<string, { name: string; title: string | null; linkedinUrl: string | null; twitterUrl: string | null }>();
  const add = (p: unknown, fallbackTitle: string | null) => {
    if (!p || typeof p !== "object") return;
    const n = p as LdNode;
    const name = clean(n.name);
    if (!name || !looksLikeName(name)) return;
    const sameAs = ([] as unknown[]).concat(n.sameAs ?? []);
    out.set(nameKey(name), { name, title: clean(n.jobTitle) ?? fallbackTitle, linkedinUrl: sameAs.map(linkedin).find(Boolean) ?? null, twitterUrl: sameAs.map(twitter).find(Boolean) ?? null });
  };
  for (const [, body] of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try {
      data = JSON.parse(body.trim());
    } catch {
      continue;
    }
    for (const node of walk(data)) {
      for (const f of ([] as unknown[]).concat(node.founder ?? [], node.founders ?? [])) add(f, "Founder");
      if (node["@type"] === "Person" && FOUNDER_RE.test(String(node.jobTitle ?? ""))) add(node, null);
    }
  }
  return [...out.values()];
}

/**
 * Team cards: a name block next to a short block that says founder ("Jane Doe" / "Co-founder & CEO"),
 * or both in one block ("Jane Doe, Co-founder", "Jane Doe – Founder & CEO").
 */
export function parseTeamBlocks(blocks: string[]): { name: string; title: string; evidence: string }[] {
  const out = new Map<string, { name: string; title: string; evidence: string }>();
  const put = (name: string, title: string, evidence: string) => {
    const k = nameKey(name);
    if (!out.has(k)) out.set(k, { name, title, evidence });
  };
  blocks.forEach((b, i) => {
    // Hyphens only count as a separator with spaces around them, so "Jean-Luc" stays one name.
    const inline = b.match(/^(.{4,50}?)(?:\s*,\s*|\s+[–—|-]\s+)(.{0,60}\b(?:co-?\s?founder|founder)\b.{0,40})$/i);
    if (inline && looksLikeName(inline[1])) return put(inline[1], inline[2].trim(), b);
    if (b.length > 70 || !FOUNDER_RE.test(b) || looksLikeName(b)) return;
    // The name usually sits just above the role; fall back to just below.
    const name = [blocks[i - 1], blocks[i + 1]].find((x) => x && looksLikeName(x));
    if (name) put(name, b, `${name} · ${b}`);
  });
  return [...out.values()];
}

/** The founder's LinkedIn link, if one appears near their name in the markup. */
export function linkNear(html: string, name: string, kind: "linkedin" | "twitter"): string | null {
  const at = html.indexOf(name);
  if (at < 0) return null;
  const window = html.slice(Math.max(0, at - 600), at + 1200);
  const re = kind === "linkedin" ? /href="(https?:\/\/(?:[\w-]+\.)?linkedin\.com\/in\/[^"#?]+)/gi : /href="(https?:\/\/(?:www\.)?(?:twitter|x)\.com\/\w+)"/gi;
  const hits = [...window.matchAll(re)].map((m) => ({ url: m[1], d: Math.abs(m.index! - (at - Math.max(0, at - 600))) }));
  hits.sort((a, b) => a.d - b.d);
  return hits[0] ? (kind === "linkedin" ? linkedin(hits[0].url) : twitter(hits[0].url)) : null;
}

/** A published address at the company's domain whose local part clearly names this founder. */
export function publishedEmailFor(html: string, name: string, domain: string): string | null {
  const parts = nameKey(name).split(" ");
  if (parts.length < 2) return null;
  const [first, last] = [parts[0], parts.at(-1)!];
  const wanted = new Set([first, `${first}.${last}`, `${first}${last}`, `${first[0]}${last}`, `${first}_${last}`, `${first[0]}.${last}`]);
  const esc = domain.replace(/\./g, "\\.");
  for (const m of decodeEntities(html).matchAll(new RegExp(`([a-z0-9._%+-]+)@(?:[a-z0-9-]+\\.)*${esc}(?![\\w.-]*[a-z0-9])`, "gi"))) {
    if (wanted.has(m[1].toLowerCase())) return `${m[1].toLowerCase()}@${domain}`;
  }
  return null;
}

/** Disallowed path prefixes for `*` (and our own agent) in a robots.txt. */
export function robotsDisallows(txt: string, agent = "remorabot"): string[] {
  const groups: { agents: string[]; disallow: string[]; allowAll: boolean }[] = [];
  let cur: (typeof groups)[number] | null = null;
  let lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([\w-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const [key, val] = [m[1].toLowerCase(), m[2].trim()];
    if (key === "user-agent") {
      if (!lastWasAgent || !cur) groups.push((cur = { agents: [], disallow: [], allowAll: false }));
      cur.agents.push(val.toLowerCase());
      lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (cur && key === "disallow" && val) cur.disallow.push(val);
    }
  }
  const mine = groups.find((g) => g.agents.some((a) => a !== "*" && agent.includes(a)));
  return (mine ?? groups.find((g) => g.agents.includes("*")))?.disallow ?? [];
}

const PAGES = ["/", "/about", "/about-us", "/team", "/company", "/our-team"];

export async function scanWebsite(domain: string, companyName?: string): Promise<FounderCandidate[]> {
  const origin = `https://${domain}`;
  const robots = await getText(`${origin}/robots.txt`, { retries: 0, timeoutMs: 8000 }).catch(() => "");
  const blocked = robotsDisallows(robots);
  const found = new Map<string, FounderCandidate>();
  for (const path of PAGES) {
    if (blocked.some((p) => p === "/" || path.startsWith(p.replace(/\*.*$/, "")))) continue;
    const url = origin + path;
    let html: string;
    try {
      html = await getHtml(url, { retries: 0, timeoutMs: 10000 });
    } catch (e) {
      if (e instanceof FetchError && e.status === 429) break;
      continue;
    }
    if (html.length > 3_000_000) continue;
    const people = [
      ...parseJsonLdFounders(html).map((p) => ({ ...p, evidence: `Structured data on ${path} names ${p.name}${p.title ? ` (${p.title})` : ""}` })),
      ...parseTeamBlocks(textBlocks(html)).map((p) => ({ ...p, linkedinUrl: null, twitterUrl: null, evidence: `Text on ${path}: “${p.evidence}”` })),
    ];
    for (const p of people) {
      if (p.title && p.title !== "Founder" && !isOwnFounderTitle(p.title, companyName)) continue;
      const k = nameKey(p.name);
      if (found.has(k)) continue;
      found.set(k, {
        name: p.name,
        title: p.title,
        linkedinUrl: p.linkedinUrl ?? linkNear(html, p.name, "linkedin"),
        twitterUrl: p.twitterUrl ?? linkNear(html, p.name, "twitter"),
        email: publishedEmailFor(html, p.name, domain),
        source: "website",
        sourceUrl: url,
        evidence: p.evidence,
      });
    }
    // A team page with founders on it is enough; skip the rest.
    if (found.size && path !== "/") break;
  }
  // A page that "finds" a crowd of founders is a list of portfolio companies or customers, not this team.
  return found.size > 6 ? [] : [...found.values()];
}

/* ─────────────── Run ─────────────── */

export type FounderImportOptions = {
  limit?: number;
  sources?: ("yc" | "website")[];
  /** Fetch and report, write nothing. */
  dryRun?: boolean;
  /** Re-scan companies last checked before this date (default: 90 days ago). */
  recheckBefore?: Date;
  /** Companies with remote roles first; also include companies hiring on-site only. */
  includeOnsite?: boolean;
  onCompany?: (r: { company: string; found: FounderCandidate[]; queued: number; error?: string }) => void;
};

export async function runFounderImport(opts: FounderImportOptions = {}) {
  const { limit = 100, sources = ["yc", "website"], dryRun = false, includeOnsite = false } = opts;
  const recheckBefore = opts.recheckBefore ?? new Date(Date.now() - 90 * 86400_000);
  const companies = await db
    .select({ id: t.companies.id, slug: t.companies.slug, name: t.companies.name, domain: t.companies.domain, source: t.companies.source, sourceRef: t.companies.sourceRef, batch: t.companies.batch })
    .from(t.companies)
    .where(
      and(
        eq(t.companies.status, "active"),
        includeOnsite ? gt(t.companies.openJobs, 0) : gt(t.companies.remoteJobs, 0),
        or(isNull(t.companies.foundersCheckedAt), lt(t.companies.foundersCheckedAt, recheckBefore)),
        // Only companies we have somewhere to look for: a YC page or a website.
        sources.includes("website") ? or(isNotNull(t.companies.domain), isNotNull(t.companies.batch), eq(t.companies.source, "yc")) : or(isNotNull(t.companies.batch), eq(t.companies.source, "yc")),
      ),
    )
    .orderBy(desc(t.companies.remoteJobs), asc(t.companies.id))
    .limit(limit);
  if (!companies.length) return { companies: 0, found: 0, queued: 0, skippedKnown: 0, errors: 0 };

  // Names we must not queue again: founders already live, and anyone removed (removals are permanent).
  const ids = companies.map((c) => c.id);
  const [known, queued] = await Promise.all([
    db.select({ companyId: t.founders.companyId, name: t.founders.name }).from(t.founders).where(inArray(t.founders.companyId, ids)),
    db.select({ companyId: t.founderCandidates.companyId, name: t.founderCandidates.name }).from(t.founderCandidates).where(inArray(t.founderCandidates.companyId, ids)),
  ]);
  const skip = new Set([...known, ...queued].map((r) => `${r.companyId}:${nameKey(r.name)}`));

  const totals = { companies: companies.length, found: 0, queued: 0, skippedKnown: 0, errors: 0 };
  await pool(companies, 4, async (c) => {
    const found = new Map<string, FounderCandidate>();
    let error: string | undefined;
    try {
      const yc = sources.includes("yc") ? ycUrlFor(c) : null;
      if (yc) {
        const html = await getHtml(yc, { retries: 1, timeoutMs: 15000 }).catch((e) => {
          if (e instanceof FetchError && e.status === 404) return "";
          throw e;
        });
        for (const f of parseYcPage(html, yc)) found.set(nameKey(f.name), f);
        await new Promise((r) => setTimeout(r, 750)); // keep YC traffic gentle
      }
      // YC's list is authoritative when it has one; only read the site when it doesn't.
      if (!found.size && sources.includes("website") && c.domain) for (const f of await scanWebsite(c.domain, c.name)) found.set(nameKey(f.name), f);
    } catch (e) {
      error = (e as Error).message;
      totals.errors++;
    }
    const fresh = [...found.values()].filter((f) => !skip.has(`${c.id}:${nameKey(f.name)}`));
    totals.found += found.size;
    totals.skippedKnown += found.size - fresh.length;
    if (!dryRun) {
      if (fresh.length) {
        const rows = await db
          .insert(t.founderCandidates)
          .values(fresh.map((f) => ({ companyId: c.id, ...f })))
          .onConflictDoNothing()
          .returning({ id: t.founderCandidates.id });
        totals.queued += rows.length;
      }
      // A failed fetch leaves the company unchecked, so the next run tries again.
      if (!error) await db.update(t.companies).set({ foundersCheckedAt: new Date() }).where(eq(t.companies.id, c.id));
    } else totals.queued += fresh.length;
    opts.onCompany?.({ company: c.name, found: fresh, queued: fresh.length, error });
  });
  return totals;
}
