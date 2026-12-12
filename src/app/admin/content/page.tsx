import Link from "next/link";
import { Input } from "@/components/ui/input";
import { and, desc, eq, ilike, isNull } from "drizzle-orm";
import { db, t } from "@/db";
import { H, Table } from "@/components/admin-ui";
import { ExpireJob, FounderForm, RemoveFounder, RequestActions } from "@/components/admin-forms";
import { jobPath } from "@/lib/jobs";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminContent({ searchParams }: PageProps<"/admin/content">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const slug = typeof sp.company === "string" ? sp.company : "";
  const [requests, companies, company] = await Promise.all([
    db.select().from(t.removalRequests).where(eq(t.removalRequests.status, "open")).orderBy(desc(t.removalRequests.createdAt)).limit(50),
    q ? db.select({ id: t.companies.id, slug: t.companies.slug, name: t.companies.name, domain: t.companies.domain, remoteJobs: t.companies.remoteJobs }).from(t.companies).where(ilike(t.companies.name, `%${q}%`)).limit(20) : Promise.resolve([]),
    slug ? db.query.companies.findFirst({ where: eq(t.companies.slug, slug) }) : Promise.resolve(undefined),
  ]);
  const founders = company ? await db.select().from(t.founders).where(and(eq(t.founders.companyId, company.id), isNull(t.founders.removedAt))) : [];
  const jobs = company ? await db.select().from(t.jobs).where(and(eq(t.jobs.companyId, company.id), eq(t.jobs.status, "active"))).orderBy(desc(t.jobs.firstSeenAt)).limit(50) : [];
  return (
    <div>
      <h1 className="text-xl font-semibold">Companies, founders & requests</h1>
      <H>Open correction / removal requests ({requests.length})</H>
      <Table head={["When", "Type", "Email", "Company", "Founder", "Message", ""]} rows={requests.map((r) => [timeAgo(r.createdAt), r.kind, r.email, r.companySlug ? <Link key="c" className="underline" href={`/admin/content?company=${r.companySlug}`}>{r.companySlug}</Link> : "-", r.founderName ?? "-", <span key="m" className="text-xs">{r.message}</span>, <RequestActions key="a" id={r.id} />])} />
      <H>Find a company</H>
      <form><Input name="q" defaultValue={q} placeholder="Company name" aria-label="Company name" className="h-9 w-72" /></form>
      {companies.length > 0 && <div className="mt-3"><Table head={["Name", "Domain", "Remote jobs", ""]} rows={companies.map((c) => [c.name, c.domain, c.remoteJobs, <Link key="e" href={`/admin/content?company=${c.slug}`} className="underline">Edit</Link>])} /></div>}
      {company && (
        <>
          <H>{company.name} · <Link href={`/startups/company/${company.slug}`} className="text-sm font-normal underline">view</Link></H>
          <FounderForm companyId={company.id} />
          <div className="mt-3"><Table head={["Founder", "Title", "LinkedIn", "Email", "Status", "Source", ""]} rows={founders.map((f) => [f.name, f.title, f.linkedinUrl ? "yes" : "", f.email ?? "", f.emailStatus ?? "", f.sourceUrl ? <a key="s" href={f.sourceUrl} className="underline" target="_blank" rel="noopener">source</a> : f.source, <RemoveFounder key="r" id={f.id} />])} /></div>
          <H>Active jobs</H>
          <Table head={["Title", "Location", "Last seen", ""]} rows={jobs.map((j) => [<Link key="t" href={jobPath(j)} className="underline">{j.title}</Link>, j.locationRaw, timeAgo(j.lastSeenAt), <ExpireJob key="x" id={j.id} />])} />
        </>
      )}
    </div>
  );
}
