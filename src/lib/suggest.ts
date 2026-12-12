import { and, desc, eq, gt, sql, type AnyColumn } from "drizzle-orm";
import { db, t } from "@/db";
import { logoFor } from "./companies";
import { JOB_HUBS } from "./taxonomy";

export type Suggestion =
  | { type: "topic"; label: string; href: string }
  | { type: "role"; label: string; q: string; count: number }
  | { type: "company"; label: string; href: string; count: number; logo: string | null };

// Hubs people actually type: fields and skills ("React", "Design"), not the duplicate alias hubs.
const TOPICS = [
  ...new Map(
    JOB_HUBS.map((h) => {
      const label = h.title.replace(/^Remote /, "").replace(/ Jobs$/, "");
      return [label.toLowerCase(), { label, href: `/jobs/${h.slug}`, key: label.toLowerCase() }] as const;
    }).reverse(), // first hub with a given label wins
  ).values(),
];

/** Builds an English prefix tsquery ("senior reac" → "senior & reac:*") so the GIN search index is used. */
function prefixQuery(q: string) {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 5) ?? [];
  if (!words.length) return null;
  return words.map((w, i) => (i === words.length - 1 ? `${w}:*` : w)).join(" & ");
}

/** Every typed word must start a word in the column ("rea" matches "React", not "Creative"). */
function wordPrefixes(col: AnyColumn, q: string) {
  const words = q.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.slice(0, 5) ?? [];
  return and(...words.map((w) => sql`${col} ~* ${`\\m${w}`}`))!;
}

export async function suggest(raw: string): Promise<Suggestion[]> {
  const q = raw.trim().slice(0, 60);
  if (q.length < 2) return [];
  const needle = q.toLowerCase();

  const topics = TOPICS.filter((h) => h.key.startsWith(needle) || h.key.includes(` ${needle}`))
    .sort((a, b) => Number(!a.key.startsWith(needle)) - Number(!b.key.startsWith(needle)) || a.key.length - b.key.length)
    .slice(0, 3)
    .map((h): Suggestion => ({ type: "topic", label: h.label, href: h.href }));

  const tsq = prefixQuery(q);
  const startsWith = `${needle.replace(/[%_\\]/g, "")}%`;

  const [roles, companies] = await Promise.all([
    tsq
      ? db
          .select({ title: sql<string>`min(${t.jobs.title})`, n: sql<number>`count(*)::int` })
          .from(t.jobs)
          .where(and(eq(t.jobs.status, "active"), eq(t.jobs.remoteType, "remote"), sql`${t.jobs.search} @@ to_tsquery('english', ${tsq})`, wordPrefixes(t.jobs.title, q)))
          .groupBy(sql`lower(${t.jobs.title})`)
          // Popular titles first; a title that starts with what was typed counts triple.
          .orderBy(sql`count(*) * (case when bool_or(lower(${t.jobs.title}) like ${startsWith}) then 3 else 1 end) desc`, sql`length(min(${t.jobs.title}))`)
          .limit(4)
      : [],
    db
      .select({ slug: t.companies.slug, name: t.companies.name, logoUrl: t.companies.logoUrl, domain: t.companies.domain, n: t.companies.remoteJobs })
      .from(t.companies)
      .where(and(eq(t.companies.status, "active"), gt(t.companies.remoteJobs, 0), tsq ? wordPrefixes(t.companies.name, q) : sql`false`))
      .orderBy(sql`(lower(${t.companies.name}) like ${startsWith}) desc`, desc(t.companies.remoteJobs))
      .limit(2),
  ]);

  // A company whose name starts with the query ("strip" → Stripe) is likely what they want: lift it above roles.
  const co = companies.map((c) => ({ lead: c.name.toLowerCase().startsWith(needle), s: { type: "company", label: c.name, href: `/jobs/company/${c.slug}`, count: c.n, logo: logoFor(c) } as Suggestion }));
  return [
    ...topics,
    ...co.filter((c) => c.lead).map((c) => c.s),
    ...roles.map((r): Suggestion => ({ type: "role", label: r.title, q: r.title, count: r.n })),
    ...co.filter((c) => !c.lead).map((c) => c.s),
  ];
}
