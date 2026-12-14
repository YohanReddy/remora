import Link from "next/link";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db, t } from "@/db";
import { H, Stat } from "@/components/admin-ui";
import { FounderReviewGroup } from "@/components/admin-forms";

export const dynamic = "force-dynamic";

const PAGE = 40;

export default async function AdminFounders({ searchParams }: PageProps<"/admin/founders">) {
  const sp = await searchParams;
  const source = sp.source === "yc" || sp.source === "website" ? sp.source : null;
  const pending = and(eq(t.founderCandidates.status, "pending"), source ? eq(t.founderCandidates.source, source) : undefined);

  const [counts, coverage, live, pageCompanies] = await Promise.all([
    db.select({ status: t.founderCandidates.status, source: t.founderCandidates.source, n: sql<number>`count(*)::int` }).from(t.founderCandidates).groupBy(t.founderCandidates.status, t.founderCandidates.source),
    db
      .select({ checked: sql<number>`count(*) filter (where ${t.companies.foundersCheckedAt} is not null)::int`, hiring: sql<number>`count(*)::int` })
      .from(t.companies)
      .where(and(eq(t.companies.status, "active"), gt(t.companies.remoteJobs, 0))),
    db.select({ n: sql<number>`count(distinct ${t.founders.companyId})::int` }).from(t.founders).where(sql`${t.founders.removedAt} is null`),
    // Companies with the most remote roles first: those are the profiles members open.
    db
      .select({ id: t.companies.id, name: t.companies.name, slug: t.companies.slug, domain: t.companies.domain, remoteJobs: t.companies.remoteJobs })
      .from(t.companies)
      .where(inArray(t.companies.id, db.selectDistinct({ id: t.founderCandidates.companyId }).from(t.founderCandidates).where(pending)))
      .orderBy(desc(t.companies.remoteJobs))
      .limit(PAGE),
  ]);
  const candidates = pageCompanies.length
    ? await db.select().from(t.founderCandidates).where(and(pending, inArray(t.founderCandidates.companyId, pageCompanies.map((c) => c.id)))).orderBy(t.founderCandidates.id)
    : [];
  const liveNames = pageCompanies.length
    ? await db.select({ companyId: t.founders.companyId, name: t.founders.name }).from(t.founders).where(and(inArray(t.founders.companyId, pageCompanies.map((c) => c.id)), sql`${t.founders.removedAt} is null`))
    : [];

  const n = (status: string, src?: string) => counts.filter((c) => c.status === status && (!src || c.source === src)).reduce((a, c) => a + c.n, 0);
  const cov = coverage[0] ?? { checked: 0, hiring: 0 };
  const filterLink = (s: string | null, label: string) => (
    <Link href={s ? `/admin/founders?source=${s}` : "/admin/founders"} className={`text-sm font-normal ${source === s ? "font-medium" : "text-muted-foreground underline"}`}>{label}</Link>
  );

  return (
    <div>
      <h1 className="text-xl font-semibold">Founder review</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        Founders found on YC company pages and on companies&apos; own sites. Nothing here is visible to members until you approve it. Run more with <code className="text-xs">pnpm ingest founders 200</code>.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Waiting for review" value={n("pending")} sub={`${n("pending", "yc")} YC · ${n("pending", "website")} website`} />
        <Stat label="Approved" value={n("approved")} sub={`${n("rejected")} rejected`} />
        <Stat label="Companies with founders live" value={live[0]?.n ?? 0} />
        <Stat label="Remote-hiring companies checked" value={`${cov.checked} / ${cov.hiring}`} />
      </div>
      <H>
        Waiting ({n("pending")}) · {filterLink(null, "all")} · {filterLink("yc", "YC")} · {filterLink("website", "website")}
      </H>
      {!pageCompanies.length && <p className="text-sm text-muted-foreground">Nothing waiting. Run the import to queue more.</p>}
      <div className="flex flex-col gap-4">
        {pageCompanies.map((c) => (
          <FounderReviewGroup
            key={c.id}
            company={{ name: c.name, slug: c.slug, domain: c.domain, remoteJobs: c.remoteJobs, liveFounders: liveNames.filter((f) => f.companyId === c.id).map((f) => f.name) }}
            candidates={candidates.filter((f) => f.companyId === c.id).map((f) => ({ id: f.id, name: f.name, title: f.title, linkedinUrl: f.linkedinUrl, twitterUrl: f.twitterUrl, email: f.email, source: f.source, sourceUrl: f.sourceUrl, evidence: f.evidence }))}
          />
        ))}
      </div>
      {pageCompanies.length === PAGE && <p className="mt-4 text-sm text-muted-foreground">Showing the first {PAGE} companies. Review these to see more.</p>}
    </div>
  );
}
